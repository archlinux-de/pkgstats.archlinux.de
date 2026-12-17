package submit

import (
	"net/http"
	"net/netip"
	"testing"
	"time"
)

func TestSQLiteRateLimiter_SeparateWindows(t *testing.T) {
	handler, db := setupTestHandler(t)
	start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	now := start
	handler.repo.now = func() time.Time { return now }
	limiter := NewSQLiteRateLimiter(db)
	limiter.now = handler.repo.now
	limiter.limit = 1
	handler.limiter = limiter

	body := validRequestBody()
	if w := submitRequest(handler, body); w.Code != http.StatusNoContent {
		t.Fatalf("first submission: got %d", w.Code)
	}
	now = start.Add(24 * time.Hour)
	if w := submitRequestFrom(handler, body, "192.0.2.1", "pkgstats/3.5.4"); w.Code != http.StatusNoContent {
		t.Fatalf("expected another network to be allowed, got %d", w.Code)
	}
	var keys int
	if err := db.QueryRow("SELECT COUNT(*) FROM rate_limit WHERE timestamp = ?", start.Unix()).Scan(&keys); err != nil {
		t.Fatal(err)
	}
	if keys != 1 {
		t.Fatalf("expected only the original network key after one day, got %d keys", keys)
	}
	if w := submitRequest(handler, body); w.Code != http.StatusTooManyRequests {
		t.Fatalf("expected network limit after one day, got %d", w.Code)
	}
	now = start.Add(7 * 24 * time.Hour)
	if w := submitRequest(handler, body); w.Code != http.StatusNoContent {
		t.Fatalf("expected network limit to expire after seven days, got %d", w.Code)
	}
}

func TestAnonymizeIP_IPv4(t *testing.T) {
	ip := netip.MustParseAddr("192.168.1.100")
	result := AnonymizeIP(ip)
	if result != "192.168.1.0" {
		t.Errorf("AnonymizeIP(%s) = %q, want %q", ip, result, "192.168.1.0")
	}
}

func TestAnonymizeIP_IPv6(t *testing.T) {
	ip := netip.MustParseAddr("2a02:fb00::1")
	result := AnonymizeIP(ip)
	// Keeps first 48 bits (6 bytes), zeroes last 80 bits
	if result != "2a02:fb00::" {
		t.Errorf("AnonymizeIP(%s) = %q, want %q", ip, result, "2a02:fb00::")
	}
}

func TestAnonymizeIP_Invalid(t *testing.T) {
	result := AnonymizeIP(netip.Addr{})
	if result != "" {
		t.Errorf("AnonymizeIP(invalid) = %q, want empty", result)
	}
}

func TestGetClientIP_XRealIP(t *testing.T) {
	r, _ := http.NewRequest(http.MethodPost, "/", nil)
	r.Header.Set("X-Real-IP", "198.51.100.10")

	ip := getClientIP(r)
	expected := netip.MustParseAddr("198.51.100.10")
	if ip != expected {
		t.Errorf("getClientIP() = %v, want %v", ip, expected)
	}
}

func TestGetClientIP_IgnoresXForwardedFor(t *testing.T) {
	r, _ := http.NewRequest(http.MethodPost, "/", nil)
	r.Header.Set("X-Forwarded-For", "203.0.113.50")
	r.RemoteAddr = "192.0.2.1:12345"

	ip := getClientIP(r)
	expected := netip.MustParseAddr("192.0.2.1")
	if ip != expected {
		t.Errorf("getClientIP() = %v, want %v", ip, expected)
	}
}

func TestGetClientIP_RemoteAddr(t *testing.T) {
	r, _ := http.NewRequest(http.MethodPost, "/", nil)
	r.RemoteAddr = "192.0.2.1:12345"

	ip := getClientIP(r)
	expected := netip.MustParseAddr("192.0.2.1")
	if ip != expected {
		t.Errorf("getClientIP() = %v, want %v", ip, expected)
	}
}

func TestGetClientIP_IPv6RemoteAddr(t *testing.T) {
	r, _ := http.NewRequest(http.MethodPost, "/", nil)
	r.RemoteAddr = "[::1]:12345"

	ip := getClientIP(r)
	expected := netip.MustParseAddr("::1")
	if ip != expected {
		t.Errorf("getClientIP() = %v, want %v", ip, expected)
	}
}
