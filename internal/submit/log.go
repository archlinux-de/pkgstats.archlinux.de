package submit

import (
	"crypto/sha256"
	"encoding/hex"
	"net/netip"
)

// LogEntry is the raw record of an accepted submission. It allows analyzing
// malicious patterns and recovering the aggregate tables from data poisoning.
type LogEntry struct {
	IP          string
	Payload     string
	PayloadHash string
	Fingerprint []byte
	Country     string
}

// NewLogEntry captures the raw payload of an accepted submission.
// The hash of the payload identifies identical payloads across submissions.
// The country is recorded as derived server-side, since the GeoIP lookup is
// not reproducible once the GeoIP database changes.
func NewLogEntry(clientIP netip.Addr, body []byte, country string) *LogEntry {
	ip := ""
	if clientIP.IsValid() {
		ip = clientIP.String()
	}

	hash := sha256.Sum256(body)
	payloadHash := hex.EncodeToString(hash[:])

	// The fingerprint is deliberately scoped to an identical request from the
	// same client address. It is retained only in the short-lived dedup table.
	var fingerprint []byte
	if ip != "" {
		sum := sha256.Sum256([]byte(ip + "\x00" + payloadHash))
		fingerprint = sum[:]
	}

	return &LogEntry{
		IP:          ip,
		Payload:     string(body),
		PayloadHash: payloadHash,
		Fingerprint: fingerprint,
		Country:     country,
	}
}
