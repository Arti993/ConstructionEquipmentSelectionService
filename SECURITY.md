# Security

Never commit .env files, database URLs, session secrets, API keys, real estimates
or customer catalogues. The demonstration catalogue is synthetic.

For a public deployment, configure HTTPS, a strong persistent SESSION_SECRET,
backups, network rate limiting and appropriate retention. A workspace cookie is
a bearer credential: do not share it. MCP keys grant access to one workspace.
Trace collection can contain user input and must be configured accordingly.

Do not post credentials or customer documents in public issues. Report sensitive
findings privately to the repository owner before publishing reproduction details.

Known limits: no email verification/recovery, OAuth, team permissions, distributed
IP limits or one-use export links. Application tests do not certify infrastructure.
