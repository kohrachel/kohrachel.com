# Values Terraform hands back after apply. Read one with `terraform output -raw <name>`.

# The dev Workers AI token, for CLOUDFLARE_AI_TOKEN in local development and previews.
output "app_workers_ai_dev_token" {
  value     = cloudflare_account_token.app_workers_ai_dev.value
  sensitive = true
}

# The prod Workers AI token, for CLOUDFLARE_AI_TOKEN in production.
output "app_workers_ai_prod_token" {
  value     = cloudflare_account_token.app_workers_ai_prod.value
  sensitive = true
}

# The dev R2 access key ID, for local development and previews.
output "app_r2_dev_access_key_id" {
  value = cloudflare_account_token.app_r2_dev.id
}

# The dev R2 secret access key. R2 defines it as the SHA-256 hash of the token.
output "app_r2_dev_secret_access_key" {
  value     = sha256(cloudflare_account_token.app_r2_dev.value)
  sensitive = true
}

# The prod R2 access key ID, for production.
output "app_r2_prod_access_key_id" {
  value = cloudflare_account_token.app_r2_prod.id
}

# The prod R2 secret access key. R2 defines it as the SHA-256 hash of the token.
output "app_r2_prod_secret_access_key" {
  value     = sha256(cloudflare_account_token.app_r2_prod.value)
  sensitive = true
}
