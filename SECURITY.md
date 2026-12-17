# Security policy

- Report vulnerabilities privately to the repository owner instead of opening
  a public issue with exploit details.
- Passwords are scrypt-hashed; session ids and API tokens are stored hashed.
- Webhook and destination health-check requests to private hosts are blocked.
- Dangerous URL schemes (javascript:, data:, file:) cannot be shortened.
- Run LinkForge behind HTTPS (reverse proxy) in production and keep the data
  file out of public directories; it contains password hashes and click data.
