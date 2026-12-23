package store

import (
	"context"
	"fmt"
	"slices"
	"time"

	"crm/pkg/model"
)

// PlatformOverview reads every workspace through platform_overview, which alone may
// cross the tenant boundary. Only the platform admin's route may call it.
func (s *Store) PlatformOverview(ctx context.Context, todayStart time.Time) (model.PlatformOverview, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT workspace_id::text, name, created_at, COALESCE(owner_email, ''), members, contacts, companies,
		       products, open_deals, currency, won_count, won_minor, today_count, today_minor
		  FROM platform_overview($1)`, todayStart)
	if err != nil {
		return model.PlatformOverview{}, fmt.Errorf("platform overview: %w", err)
	}
	defer rows.Close()

	out := model.PlatformOverview{Businesses: []model.BusinessOverview{}, Won: []model.Sales{}, Today: []model.Sales{}}
	won, today := map[string]*model.Sales{}, map[string]*model.Sales{}
	for rows.Next() {
		var b model.BusinessOverview
		var currency *string
		var wonSales, todaySales model.Sales
		if err := rows.Scan(&b.ID, &b.Name, &b.CreatedAt, &b.OwnerEmail, &b.Members, &b.Contacts, &b.Companies,
			&b.Products, &b.OpenDeals, &currency, &wonSales.Count, &wonSales.Minor, &todaySales.Count, &todaySales.Minor); err != nil {
			return model.PlatformOverview{}, fmt.Errorf("scan platform overview: %w", err)
		}
		// A workspace spans several rows, one per currency, in order.
		if n := len(out.Businesses); n == 0 || out.Businesses[n-1].ID != b.ID {
			b.Won, b.Today = []model.Sales{}, []model.Sales{}
			out.Businesses = append(out.Businesses, b)
		}
		cur := &out.Businesses[len(out.Businesses)-1]
		if currency == nil {
			continue
		}
		wonSales.Currency, todaySales.Currency = *currency, *currency
		cur.Won = append(cur.Won, wonSales)
		add(won, wonSales)
		if todaySales.Count > 0 {
			cur.Today = append(cur.Today, todaySales)
			add(today, todaySales)
		}
	}
	if err := rows.Err(); err != nil {
		return model.PlatformOverview{}, fmt.Errorf("read platform overview: %w", err)
	}
	out.Won, out.Today = flatten(won), flatten(today)
	return out, nil
}

func add(totals map[string]*model.Sales, s model.Sales) {
	t, ok := totals[s.Currency]
	if !ok {
		t = &model.Sales{Currency: s.Currency}
		totals[s.Currency] = t
	}
	t.Count += s.Count
	t.Minor += s.Minor
}

func flatten(totals map[string]*model.Sales) []model.Sales {
	out := make([]model.Sales, 0, len(totals))
	for _, t := range totals {
		out = append(out, *t)
	}
	slices.SortFunc(out, func(a, b model.Sales) int {
		if a.Currency < b.Currency {
			return -1
		}
		if a.Currency > b.Currency {
			return 1
		}
		return 0
	})
	return out
}
