# Values Terraform hands back after apply. Read one with `terraform output -raw <name>`.

# The dev Workers AI token, for CLOUDFLARE_AI_TOKEN in local development and previews.
output "app_workers_ai_dev_token" {
  value     = cloudflare_account_token.app_workers_ai_dev.value
  sensitive = true
}

# The prod Workers AI token, for CLOUDFLARE_AI_TOKEN on the live site.
output "app_workers_ai_prod_token" {
  value     = cloudflare_account_token.app_workers_ai_prod.value
  sensitive = true
}
