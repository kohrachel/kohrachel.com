# Roadmap

The goal is for this folder to describe everything bluebook runs on.

## Managed here

| Resource | Name | For |
| --- | --- | --- |
| R2 bucket | `bluebook-audio-dev` | Audio in local development and previews |
| R2 bucket | `bluebook-audio-prod` | Audio in production |
| R2 bucket | `bluebook-terraform-state` | Terraform's state file |
| CORS rule | on `bluebook-audio-dev` | Lets pages on localhost upload and play audio |
| CORS rule | on `bluebook-audio-prod` | Lets pages on the production site upload and play audio |

## Tokens

Every Cloudflare credential, whoever made it.

| Token | Made by | Used by | Can do | Limited to |
| --- | --- | --- | --- | --- |
| `bluebook-terraform` | Hand | Terraform | Manage R2, create tokens | The account |
| `bluebook-terraform-state` | Hand | Terraform | Read and write objects | The `bluebook-terraform-state` bucket |
| `bluebook-app-workers-ai-dev` | Terraform | The app, in development | Call Workers AI | The account |
| `bluebook-app-workers-ai-prod` | Terraform | The app, in production | Call Workers AI | The account |
| `bluebook-app-r2-dev` | Terraform | The app, in development | Read and write objects | The `bluebook-audio-dev` bucket |
| `bluebook-app-r2-prod` | Terraform | The app, in production | Read and write objects | The `bluebook-audio-prod` bucket |

The two made by hand stay that way, since Terraform needs them to start.
Add a row here whenever a token is added.

## Still set up by hand

| What | Where |
| --- | --- |
| Environment variables, domains | Vercel dashboard |
| Database, main site's storage buckets | Supabase |
| DNS for kohrachel.com | Cloudflare dashboard |

## Todos, in order

- [x] 1. Apply for the first time. See [Importing](importing.md) if the
      buckets already exist.
- [x] 2. Move the state file somewhere shared and private. It is in the
      `bluebook-terraform-state` R2 bucket. See [State](state.md).
- [ ] 3. Add Vercel's environment variables and domains. Only after step 2,
      because the values are secrets and end up in the state file.
- [ ] 4. Add kohrachel.com's DNS records to `cloudflare.tf`. Import them;
      never recreate them, since a missing record takes the sites offline.
- [ ] 5. Decide whether Supabase is worth adding.
- [ ] 6. If bluebook moves to its own server, define the server here.

Not verified: that the Vercel and Supabase providers cover steps 3 and 5.
