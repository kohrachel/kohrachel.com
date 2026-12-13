# Layout

Terraform reads every `.tf` file in `infra/` as one program. The split is for
people.

| File | Holds |
| --- | --- |
| `versions.tf` | The Terraform version and each provider's version |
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

- Terraform labels say what the resource is for, then the environment:
  `audio_dev`, `audio_prod`.
- Real resource names follow `<project>-<purpose>-<environment>`:
  `bluebook-audio-dev`, `bluebook-audio-prod`.
- Variables start with the service they belong to: `cloudflare_account_id`.
