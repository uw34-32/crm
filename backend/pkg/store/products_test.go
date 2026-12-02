package store

import (
	"context"
	"errors"
	"testing"

	"crm/pkg/model"
)

func TestSaleTakesStockAndDeleteReturnsIt(t *testing.T) {
	b := newBoard(t)
	ctx := context.Background()
	p, err := b.s.CreateProduct(ctx, b.w.ID, model.ProductInput{Name: "Mug", PriceMinor: 500, Currency: "USD", Stock: 5})
	if err != nil {
		t.Fatalf("CreateProduct: %v", err)
	}
	sell := func(qty int) (model.Deal, error) {
		return b.s.CreateDeal(ctx, b.w.ID, model.DealInput{PipelineID: b.p.ID, Title: "Mug", Currency: "USD", ProductID: &p.ID, Quantity: qty})
	}
	d, err := sell(3)
	if err != nil {
		t.Fatalf("sell 3: %v", err)
	}
	if d.ProductID == nil || *d.ProductName != "Mug" || d.Quantity != 3 {
		t.Fatalf("deal product = %v %v %d", d.ProductID, d.ProductName, d.Quantity)
	}
	if got, _ := b.s.GetProduct(ctx, b.w.ID, p.ID); got.Stock != 2 {
		t.Fatalf("stock after sale = %d, want 2", got.Stock)
	}
	if _, err := sell(3); !errors.Is(err, ErrInsufficientStock) {
		t.Fatalf("oversell error = %v, want ErrInsufficientStock", err)
	}
	if got, _ := b.s.GetProduct(ctx, b.w.ID, p.ID); got.Stock != 2 {
		t.Fatalf("a refused sale changed the stock to %d", got.Stock)
	}
	if err := b.s.DeleteDeal(ctx, b.w.ID, d.ID); err != nil {
		t.Fatalf("DeleteDeal: %v", err)
	}
	if got, _ := b.s.GetProduct(ctx, b.w.ID, p.ID); got.Stock != 5 {
		t.Fatalf("stock after deleting the sale = %d, want 5", got.Stock)
	}
	if _, err := b.s.CreateDeal(ctx, b.w.ID, model.DealInput{PipelineID: b.p.ID, Title: "x", Currency: "USD", ProductID: ptr("not-a-uuid")}); !errors.Is(err, ErrProductNotFound) {
		t.Fatalf("unknown product error = %v, want ErrProductNotFound", err)
	}
}

func ptr(s string) *string { return &s }
