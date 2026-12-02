package store

import (
	"context"
	"errors"
	"fmt"

	"crm/pkg/model"

	"github.com/jackc/pgx/v5"
)

var (
	// ErrProductNotFound covers a nonexistent product, a deleted one, one in another
	// workspace, and a malformed ID, so callers cannot tell them apart.
	ErrProductNotFound = errors.New("product not found")
	// ErrInsufficientStock means a sale asked for more units than the product has.
	ErrInsufficientStock = errors.New("not enough stock")
)

const productColumns = `p.id::text, p.workspace_id::text, p.name, p.price_minor, p.currency, p.stock, p.created_at, p.updated_at`

func scanProduct(row pgx.Row) (model.Product, error) {
	var p model.Product
	err := row.Scan(&p.ID, &p.WorkspaceID, &p.Name, &p.PriceMinor, &p.Currency, &p.Stock, &p.CreatedAt, &p.UpdatedAt)
	return p, err
}

// ListProducts returns one page of the workspace's live products ordered by name
// without regard to case and then by ID. Search matches the name.
func (s *Store) ListProducts(ctx context.Context, workspaceID string, params model.ListParams) (model.Page[model.Product], error) {
	p := params.Bounded()
	var page model.Page[model.Product]
	err := s.InWorkspace(ctx, workspaceID, func(q Querier) error {
		rows, err := q.Query(ctx, `
			SELECT `+productColumns+`
			  FROM products p
			 WHERE p.workspace_id = $1::text::uuid AND p.deleted_at IS NULL
			   AND ($2::text IS NULL OR p.name ILIKE $2 ESCAPE '\')
			 ORDER BY lower(p.name), p.id
			 LIMIT $3 OFFSET $4`, workspaceID, containsPattern(p.Search), p.Limit+1, p.Offset)
		if err != nil {
			return fmt.Errorf("list products: %w", err)
		}
		page, err = collectPage(rows, p, func(row pgx.CollectableRow) (model.Product, error) { return scanProduct(row) })
		if err != nil {
			return fmt.Errorf("list products: %w", err)
		}
		return nil
	})
	return page, err
}

// CreateProduct inserts a product into the workspace.
func (s *Store) CreateProduct(ctx context.Context, workspaceID string, in model.ProductInput) (model.Product, error) {
	var p model.Product
	err := s.InWorkspace(ctx, workspaceID, func(q Querier) error {
		var err error
		p, err = scanProduct(q.QueryRow(ctx, `
			INSERT INTO products AS p (workspace_id, name, price_minor, currency, stock)
			VALUES ($1::text::uuid, $2, $3, $4, $5)
			RETURNING `+productColumns,
			workspaceID, in.Name, in.PriceMinor, in.Currency, in.Stock))
		if hasCode(err, pgForeignKeyViolation) {
			return ErrWorkspaceNotFound
		}
		if err != nil {
			return fmt.Errorf("insert product: %w", err)
		}
		return nil
	})
	if err != nil {
		return model.Product{}, err
	}
	return p, nil
}

// GetProduct returns a live product of the workspace, or ErrProductNotFound.
func (s *Store) GetProduct(ctx context.Context, workspaceID, id string) (model.Product, error) {
	if !validUUID(id) {
		return model.Product{}, ErrProductNotFound
	}
	var p model.Product
	err := s.InWorkspace(ctx, workspaceID, func(q Querier) error {
		var err error
		p, err = scanProduct(q.QueryRow(ctx, `
			SELECT `+productColumns+`
			  FROM products p
			 WHERE p.workspace_id = $1::text::uuid AND p.id = $2::text::uuid AND p.deleted_at IS NULL`,
			workspaceID, id))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrProductNotFound
		}
		if err != nil {
			return fmt.Errorf("read product: %w", err)
		}
		return nil
	})
	if err != nil {
		return model.Product{}, err
	}
	return p, nil
}

// UpdateProduct changes the fields the patch names, or returns ErrProductNotFound.
func (s *Store) UpdateProduct(ctx context.Context, workspaceID, id string, patch model.ProductPatch) (model.Product, error) {
	if !validUUID(id) {
		return model.Product{}, ErrProductNotFound
	}
	var p model.Product
	err := s.InWorkspace(ctx, workspaceID, func(q Querier) error {
		var err error
		p, err = scanProduct(q.QueryRow(ctx, `
			UPDATE products AS p
			   SET name = COALESCE($3, p.name),
			       price_minor = COALESCE($4, p.price_minor),
			       currency = COALESCE($5, p.currency),
			       stock = COALESCE($6, p.stock),
			       updated_at = now()
			 WHERE p.workspace_id = $1::text::uuid AND p.id = $2::text::uuid AND p.deleted_at IS NULL
			 RETURNING `+productColumns,
			workspaceID, id, patch.Name, patch.PriceMinor, patch.Currency, patch.Stock))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrProductNotFound
		}
		if err != nil {
			return fmt.Errorf("update product: %w", err)
		}
		return nil
	})
	if err != nil {
		return model.Product{}, err
	}
	return p, nil
}

// DeleteProduct soft-deletes a live product, or returns ErrProductNotFound. Deals that
// sold it keep their product ID and quantity.
func (s *Store) DeleteProduct(ctx context.Context, workspaceID, id string) error {
	if !validUUID(id) {
		return ErrProductNotFound
	}
	return s.InWorkspace(ctx, workspaceID, func(q Querier) error {
		tag, err := q.Exec(ctx, `
			UPDATE products SET deleted_at = now(), updated_at = now()
			 WHERE workspace_id = $1::text::uuid AND id = $2::text::uuid AND deleted_at IS NULL`,
			workspaceID, id)
		if err != nil {
			return fmt.Errorf("delete product: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrProductNotFound
		}
		return nil
	})
}

// takeStock removes quantity units from a live product in one statement, so two sales
// cannot both take the last unit. It returns ErrProductNotFound or ErrInsufficientStock.
// Nothing that holds a product row waits for a pipeline or deal lock, so taking this
// one before them cannot deadlock.
func takeStock(ctx context.Context, q Querier, workspaceID, productID string, quantity int) error {
	if !validUUID(productID) {
		return ErrProductNotFound
	}
	tag, err := q.Exec(ctx, `
		UPDATE products SET stock = stock - $3, updated_at = now()
		 WHERE workspace_id = $1::text::uuid AND id = $2::text::uuid AND deleted_at IS NULL AND stock >= $3`,
		workspaceID, productID, quantity)
	if err != nil {
		return fmt.Errorf("take stock: %w", err)
	}
	if tag.RowsAffected() == 1 {
		return nil
	}
	var live bool
	err = q.QueryRow(ctx, `
		SELECT true FROM products
		 WHERE workspace_id = $1::text::uuid AND id = $2::text::uuid AND deleted_at IS NULL`,
		workspaceID, productID).Scan(&live)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrProductNotFound
	}
	if err != nil {
		return fmt.Errorf("read product: %w", err)
	}
	return ErrInsufficientStock
}

// returnStock puts units back after a sale is deleted. A product that has been deleted
// since is left alone.
func returnStock(ctx context.Context, q Querier, workspaceID, productID string, quantity int) error {
	if _, err := q.Exec(ctx, `
		UPDATE products SET stock = LEAST(stock + $3, 1000000000), updated_at = now()
		 WHERE workspace_id = $1::text::uuid AND id = $2::text::uuid AND deleted_at IS NULL`,
		workspaceID, productID, quantity); err != nil {
		return fmt.Errorf("return stock: %w", err)
	}
	return nil
}
