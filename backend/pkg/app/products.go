package app

import (
	"net/http"
	"strings"

	"crm/pkg/model"

	"github.com/go-chi/chi/v5"
)

const (
	productParam = "productID"

	// The same bounds as the schema; well below 2^53 for prices.
	maxStock = 1_000_000_000

	msgInvalidStock = "stock must be a whole number from 0 to 1000000000"
	msgInvalidPrice = "price_minor must be a whole number from 0 to 999999999999999"
)

type productRequest struct {
	Name       optionalString `json:"name"`
	PriceMinor optionalInt    `json:"price_minor"`
	Currency   optionalString `json:"currency"`
	Stock      optionalInt    `json:"stock"`
}

func (p *productRequest) normalize() string {
	if optionalNUL(p.Name.Value, p.Currency.Value) {
		return msgInvalidBody
	}
	if !requiredFits(p.Name.Value, maxNameRunes) {
		return "a name of at most 200 characters is required"
	}
	if v := p.PriceMinor.Value; v != nil && (*v < 0 || *v > maxDealValueMinor) {
		return msgInvalidPrice
	}
	if v := p.Stock.Value; v != nil && (*v < 0 || *v > maxStock) {
		return msgInvalidStock
	}
	return normalizeCurrency(p.Currency.Value)
}

// normalizeCurrency upper-cases a present code in place and returns what is wrong with it.
func normalizeCurrency(code *string) string {
	if code == nil {
		return ""
	}
	*code = strings.ToUpper(strings.TrimSpace(*code))
	if !validCurrency(*code) {
		return msgInvalidCurrency
	}
	return ""
}

func decodeProduct(w http.ResponseWriter, r *http.Request) (productRequest, bool) {
	var req productRequest
	if err := decodeText(w, r, &req); err != nil {
		errResp(w, http.StatusBadRequest, msgInvalidBody)
		return productRequest{}, false
	}
	if problem := req.normalize(); problem != "" {
		errResp(w, http.StatusBadRequest, problem)
		return productRequest{}, false
	}
	return req, true
}

func (a *App) listProducts(w http.ResponseWriter, r *http.Request) {
	workspace, _, ok := workspaceActor(w, r)
	if !ok {
		return
	}
	params, ok := listRequest(w, r)
	if !ok {
		return
	}
	ctx, cancel := a.dbContext(r)
	defer cancel()
	page, err := a.store.ListProducts(ctx, workspace.ID, params)
	if err != nil {
		crmFailure(w, "list products", err)
		return
	}
	dataResp(w, http.StatusOK, page)
}

func (a *App) createProduct(w http.ResponseWriter, r *http.Request) {
	workspace, _, ok := workspaceActor(w, r)
	if !ok {
		return
	}
	req, ok := decodeProduct(w, r)
	if !ok {
		return
	}
	switch {
	case req.Name.Value == nil:
		errResp(w, http.StatusBadRequest, "a name of at most 200 characters is required")
		return
	case req.Currency.Value == nil:
		errResp(w, http.StatusBadRequest, msgInvalidCurrency)
		return
	case req.PriceMinor.Set && req.PriceMinor.Value == nil:
		errResp(w, http.StatusBadRequest, msgInvalidPrice)
		return
	case req.Stock.Set && req.Stock.Value == nil:
		errResp(w, http.StatusBadRequest, msgInvalidStock)
		return
	}
	in := model.ProductInput{Name: *req.Name.Value, Currency: *req.Currency.Value}
	if req.PriceMinor.Value != nil {
		in.PriceMinor = *req.PriceMinor.Value
	}
	if req.Stock.Value != nil {
		in.Stock = int(*req.Stock.Value)
	}
	ctx, cancel := a.dbContext(r)
	defer cancel()
	product, err := a.store.CreateProduct(ctx, workspace.ID, in)
	if err != nil {
		crmFailure(w, "create product", err)
		return
	}
	dataResp(w, http.StatusCreated, product)
}

func (a *App) getProduct(w http.ResponseWriter, r *http.Request) {
	workspace, _, ok := workspaceActor(w, r)
	if !ok {
		return
	}
	ctx, cancel := a.dbContext(r)
	defer cancel()
	product, err := a.store.GetProduct(ctx, workspace.ID, chi.URLParam(r, productParam))
	if err != nil {
		crmFailure(w, "get product", err)
		return
	}
	dataResp(w, http.StatusOK, product)
}

func (a *App) updateProduct(w http.ResponseWriter, r *http.Request) {
	workspace, _, ok := workspaceActor(w, r)
	if !ok {
		return
	}
	req, ok := decodeProduct(w, r)
	if !ok {
		return
	}
	switch {
	case req.Name.Set && req.Name.Value == nil, req.Currency.Set && req.Currency.Value == nil:
		errResp(w, http.StatusBadRequest, "name and currency must not be null")
		return
	case req.PriceMinor.Set && req.PriceMinor.Value == nil:
		errResp(w, http.StatusBadRequest, msgInvalidPrice)
		return
	case req.Stock.Set && req.Stock.Value == nil:
		errResp(w, http.StatusBadRequest, msgInvalidStock)
		return
	case !req.Name.Set && !req.PriceMinor.Set && !req.Currency.Set && !req.Stock.Set:
		errResp(w, http.StatusBadRequest, msgNoFields)
		return
	}
	patch := model.ProductPatch{Name: req.Name.Value, PriceMinor: req.PriceMinor.Value, Currency: req.Currency.Value}
	if req.Stock.Value != nil {
		stock := int(*req.Stock.Value)
		patch.Stock = &stock
	}
	ctx, cancel := a.dbContext(r)
	defer cancel()
	product, err := a.store.UpdateProduct(ctx, workspace.ID, chi.URLParam(r, productParam), patch)
	if err != nil {
		crmFailure(w, "update product", err)
		return
	}
	dataResp(w, http.StatusOK, product)
}

func (a *App) deleteProduct(w http.ResponseWriter, r *http.Request) {
	workspace, _, ok := workspaceActor(w, r)
	if !ok {
		return
	}
	ctx, cancel := a.dbContext(r)
	defer cancel()
	if err := a.store.DeleteProduct(ctx, workspace.ID, chi.URLParam(r, productParam)); err != nil {
		crmFailure(w, "delete product", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
