package app

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func getAs(h http.Handler, path, token string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(http.MethodGet, path, nil)
	if token != "" {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, r)
	return rec
}

// Only a configured email sees the overview; everyone else gets the same 404 an unknown
// route would, and an anonymous caller gets 401.
func TestAdminOverviewIsForPlatformAdminsOnly(t *testing.T) {
	adminEmail := uniqueEmail(t)
	h := authHandler(t, WithPlatformAdmins([]string{strings.ToUpper(adminEmail)}))
	admin := register(t, h, adminEmail)
	other := register(t, h, uniqueEmail(t))

	if rec := getAs(h, "/admin/overview", ""); rec.Code != http.StatusUnauthorized {
		t.Errorf("anonymous = %d", rec.Code)
	}
	if rec := getAs(h, "/admin/overview", other.Token); rec.Code != http.StatusNotFound {
		t.Errorf("other user = %d: %s", rec.Code, rec.Body)
	}
	rec := getAs(h, "/admin/overview", admin.Token)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"businesses"`) {
		t.Errorf("admin = %d: %s", rec.Code, rec.Body)
	}
	if rec := getAs(h, "/admin/overview?since=yesterday", admin.Token); rec.Code != http.StatusBadRequest {
		t.Errorf("bad since = %d", rec.Code)
	}
	if rec := getAs(h, "/auth/me", admin.Token); !strings.Contains(rec.Body.String(), `"platform_admin":true`) {
		t.Errorf("admin me = %s", rec.Body)
	}
	if rec := getAs(h, "/auth/me", other.Token); !strings.Contains(rec.Body.String(), `"platform_admin":false`) {
		t.Errorf("other me = %s", rec.Body)
	}
}

// With no admins configured nobody gets in.
func TestAdminOverviewClosedByDefault(t *testing.T) {
	h := authHandler(t)
	u := register(t, h, uniqueEmail(t))
	if rec := getAs(h, "/admin/overview", u.Token); rec.Code != http.StatusNotFound {
		t.Errorf("= %d", rec.Code)
	}
}
