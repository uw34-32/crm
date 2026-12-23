package model

import "time"

// Sales is the won deals of one currency, in minor units.
type Sales struct {
	Currency string `json:"currency"`
	Count    int64  `json:"count"`
	Minor    int64  `json:"minor"`
}

// BusinessOverview is one workspace as the platform admin sees it. OwnerEmail is empty
// when the workspace has no owner left. Won counts every won deal, Today only those closed
// since the viewer's day began.
type BusinessOverview struct {
	ID         string    `json:"id"`
	Name       string    `json:"name"`
	OwnerEmail string    `json:"owner_email"`
	CreatedAt  time.Time `json:"created_at"`
	Members    int64     `json:"members"`
	Contacts   int64     `json:"contacts"`
	Companies  int64     `json:"companies"`
	Products   int64     `json:"products"`
	OpenDeals  int64     `json:"open_deals"`
	Won        []Sales   `json:"won"`
	Today      []Sales   `json:"today"`
}

// PlatformOverview lists every business and the totals across them. Totals are per
// currency, never converted.
type PlatformOverview struct {
	Businesses []BusinessOverview `json:"businesses"`
	Won        []Sales            `json:"won"`
	Today      []Sales            `json:"today"`
}
