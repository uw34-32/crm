package app

import (
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"crm/pkg/store"
)

// WithPlatformAdmins names the emails that may see every workspace. It is set by the
// operator, never by a request, so no account can grant itself this.
func WithPlatformAdmins(emails []string) Option {
	return func(a *App) {
		a.platformAdmins = map[string]bool{}
		for _, e := range emails {
			a.platformAdmins[strings.ToLower(strings.TrimSpace(e))] = true
		}
	}
}

// requirePlatformAdmin answers 404 to everyone else, so the route does not reveal itself.
// It must run after requireAuth. The email is read from the database, not the token.
func (a *App) requirePlatformAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		userID, ok := r.Context().Value(contextKey{}).(string)
		if !ok {
			unauthorized(w)
			return
		}
		ctx, cancel := a.dbContext(r)
		defer cancel()
		user, err := a.store.UserByID(ctx, userID)
		switch {
		case errors.Is(err, store.ErrUserNotFound):
			unauthorized(w)
			return
		case err != nil:
			log.Printf("platform admin: %v", err)
			errResp(w, http.StatusInternalServerError, msgInternal)
			return
		case !a.platformAdmins[strings.ToLower(user.Email)]:
			errResp(w, http.StatusNotFound, "not found")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// adminOverview answers GET /admin/overview?since=<RFC 3339>, where since is the start of
// the viewer's day and defaults to midnight UTC.
func (a *App) adminOverview(w http.ResponseWriter, r *http.Request) {
	since := time.Now().UTC().Truncate(24 * time.Hour)
	if raw := r.URL.Query().Get("since"); raw != "" {
		t, err := time.Parse(time.RFC3339, raw)
		if err != nil {
			errResp(w, http.StatusBadRequest, "since must be an RFC 3339 time")
			return
		}
		since = t
	}
	ctx, cancel := a.dbContext(r)
	defer cancel()
	overview, err := a.store.PlatformOverview(ctx, since)
	if err != nil {
		log.Printf("admin overview: %v", err)
		errResp(w, http.StatusInternalServerError, msgInternal)
		return
	}
	dataResp(w, http.StatusOK, overview)
}
