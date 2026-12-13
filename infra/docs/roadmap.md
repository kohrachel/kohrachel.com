# Roadmap

The goal is for this folder to describe everything bluebook runs on.

## Managed here

- R2 audio buckets and their CORS rules. Applied on 13 Dec 2026.
- The app's Workers AI tokens, one per environment.

## Still set up by hand

| What | Where |
| --- | --- |
| The `bluebook-terraform` token | Cloudflare dashboard. Stays manual, since Terraform needs it to start. |
| R2 access keys for the app | Cloudflare dashboard |
| Environment variables, domains | Vercel dashboard |
| Database, main site's storage buckets | Supabase |
| DNS for kohrachel.com | Cloudflare dashboard |

## Todos, in order

- [x] 1. Apply for the first time. See [Importing](importing.md) if the
      buckets already exist.
- [ ] 2. Move the state file somewhere shared and private, such as an R2
      bucket, before a second person or machine runs Terraform.
- [ ] 3. Add Vercel's environment variables and domains. Only after step 2,
      because the values are secrets and end up in the state file.
- [ ] 4. Add kohrachel.com's DNS records to `cloudflare.tf`. Import them;
      never recreate them, since a missing record takes the sites offline.
- [ ] 5. Decide whether Supabase is worth adding.
- [ ] 6. If bluebook moves to its own server, define the server here.

Not verified: that the Vercel and Supabase providers cover steps 3 and 5.
