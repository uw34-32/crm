package model

import "time"

// Product is something a workspace sells. PriceMinor is in minor units of Currency,
// such as cents for USD. Stock is the number of units on hand.
type Product struct {
	ID          string    `json:"id"`
	WorkspaceID string    `json:"workspace_id"`
	Name        string    `json:"name"`
	PriceMinor  int64     `json:"price_minor"`
	Currency    string    `json:"currency"`
	Stock       int       `json:"stock"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// ProductInput holds the fields of a new product.
type ProductInput struct {
	Name       string
	PriceMinor int64
	Currency   string
	Stock      int
}

// ProductPatch holds the fields to change. Nil leaves a field as it is.
type ProductPatch struct {
	Name       *string
	PriceMinor *int64
	Currency   *string
	Stock      *int
}
