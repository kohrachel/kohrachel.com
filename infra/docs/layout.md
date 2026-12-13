# Layout

Terraform reads every `.tf` file in `infra/` as one program. The split is for
people.

| File | Holds |
| --- | --- |
| `versions.tf` | The Terraform version and each provider's version |
| `backend.tf` | Where Terraform keeps its state |
| `providers.tf` | How each provider connects |
| `variables.tf` | Inputs, such as account IDs |
| `outputs.tf` | Values handed back after apply, such as generated tokens |
| `<service>.tf` | Every resource on one service, such as `cloudflare.tf` |

## Adding a service

1. Add its provider to `versions.tf`.
2. Configure it in `providers.tf`.
3. Put its resources in a new file named after it, such as `vercel.tf`.
4. Run `terraform init` and commit `.terraform.lock.hcl`.

When a service's file gets long, split it by area, such as
`cloudflare_r2.tf` and `cloudflare_dns.tf`.

## Naming

Every name ends with its environment, `dev` or `prod`. Something shared by
both environments has no suffix.

| What | Pattern | Example |
| --- | --- | --- |
| Terraform label | `<purpose>_<environment>` | `audio_dev` |
| Real resource name | `<project>-<purpose>-<environment>` | `bluebook-audio-dev` |
| Token label | `<user>_<service>_<environment>` | `app_workers_ai_dev` |
| Real token name | `<project>-<user>-<service>-<environment>` | `bluebook-app-workers-ai-dev` |
| Output | the label, then what it holds | `app_workers_ai_dev_token` |
| Variable | `<service>_<what>` | `cloudflare_account_id` |

A token is named after who uses it and what it can reach, so its name says
what breaks if it is deleted.
