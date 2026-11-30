# Security: authenticator-based two-factor authentication

## Diagnosis

Before this branch, password login issued a session after password and email verification, and the email reset link alone could reset a password. There was no stored authenticator secret, second-factor challenge or one-time recovery code.

## Implemented on this branch

- TOTP using RFC 6238 / SHA-1, six digits and a 30-second time step; compatible with Google Authenticator, Microsoft Authenticator, Aegis and other standard TOTP apps.
- AES-256-GCM encryption for pending and active secrets at rest. A 32-byte Base64 master secret named `TOTP_ENCRYPTION_KEY` is expanded into distinct encryption and recovery-HMAC subkeys with HKDF-SHA256.
- Enrollment requires the current password, the setup secret expires after ten minutes, and activation requires confirmation with a valid TOTP.
- Ten one-time recovery codes are generated with 96 bits of randomness each. Only HMAC hashes are stored; clear codes are shown once after activation.
- Password login and Google OAuth both stop before issuing a session when 2FA is enabled. A five-minute, one-use challenge travels in an HttpOnly, SameSite=Strict cookie, not in JavaScript or the response JSON.
- The challenge allows at most five incorrect codes. TOTP time steps cannot be replayed; recovery codes are consumed atomically once.
- Password reset requires a valid second factor for protected accounts. Changing the password or disabling the authenticator also requires reauthentication.
- Sensitive setup, confirmation, disable and password operations have per-IP and per-account rate limits. The reset endpoint also limits by reset token.
- Disabling 2FA revokes other sessions. Password reset revokes all sessions.
- The account screen exposes setup, manual secret/otpauth URI, one-time recovery display and disable controls.

## Operational setup before production use

1. Generate a secret locally with `openssl rand -base64 32`.
2. Add it in Vercel Project Settings → Environment Variables as `TOTP_ENCRYPTION_KEY` for Production and Preview as applicable. Use the same key across every instance that needs to decrypt the same users' secrets.
3. Never commit the real key, send it by email, put it in a NEXT_PUBLIC variable, or expose it to browser code.
4. Back up this secret securely. Rotating it without a migration that decrypts and re-encrypts TOTP secrets and re-computes recovery hashes will lock out enrolled users.
5. Deploy the database migration before enabling enrollment in production.
6. Each user should add the manual secret or otpauth URI to their authenticator app, confirm one six-digit code, and store the recovery codes somewhere safe.

The email webhook is not used to deliver TOTP secrets or recovery codes. Those values must be shown only in the authenticated setup flow and only once. Security-notification emails can be added separately; an email link must never bypass 2FA.

## Validation

CI is in progress. Do not merge until the full test suite, production build, preview deployment and smoke checks pass on the latest commit. This document describes work on the branch; it does not mean the feature is already live.
