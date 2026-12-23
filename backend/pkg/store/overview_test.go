package store

import (
	"context"
	"testing"
	"time"

	"crm/pkg/model"
)

// The platform overview reads across workspaces the app role cannot reach one by one, and
// it counts each workspace's own rows and sales, per currency.
func TestPlatformOverviewCrossesWorkspaces(t *testing.T) {
	ctx := context.Background()
	a := newBoard(t)
	b := newBoardOn(t, a.s)

	sell := func(bd board, title, currency string, minor int64) {
		d, err := bd.s.CreateDeal(ctx, bd.w.ID, model.DealInput{PipelineID: bd.p.ID, Title: title, Currency: currency, ValueMinor: minor})
		if err != nil {
			t.Fatal(err)
		}
		bd.move(t, d.ID, bd.won.ID, nil, "")
	}
	sell(a, "one", "USD", 1000)
	sell(a, "two", "USD", 500)
	sell(b, "three", "EUR", 700)
	a.deal(t, "still open")

	got, err := a.s.PlatformOverview(ctx, time.Now().Add(-time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	find := func(id string) model.BusinessOverview {
		for _, biz := range got.Businesses {
			if biz.ID == id {
				return biz
			}
		}
		t.Fatalf("workspace %s missing from the overview", id)
		return model.BusinessOverview{}
	}
	ba, bb := find(a.w.ID), find(b.w.ID)
	if ba.OwnerEmail != a.owner.Email || ba.Members != 1 || ba.OpenDeals != 1 {
		t.Errorf("a = %+v", ba)
	}
	if len(ba.Won) != 1 || ba.Won[0] != (model.Sales{Currency: "USD", Count: 2, Minor: 1500}) || len(ba.Today) != 1 || ba.Today[0].Minor != 1500 {
		t.Errorf("a sales = %+v, today = %+v", ba.Won, ba.Today)
	}
	if len(bb.Won) != 1 || bb.Won[0] != (model.Sales{Currency: "EUR", Count: 1, Minor: 700}) {
		t.Errorf("b sales = %+v", bb.Won)
	}
	if len(got.Won) < 2 {
		t.Errorf("totals = %+v, want at least USD and EUR", got.Won)
	}

	// Nothing counts as today when the day starts in the future.
	later, err := a.s.PlatformOverview(ctx, time.Now().Add(time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	for _, biz := range later.Businesses {
		if len(biz.Today) != 0 {
			t.Fatalf("%s has sales today = %+v", biz.ID, biz.Today)
		}
	}
}
