# Values Terraform hands back after apply. Read one with `terraform output -raw <name>`.

# The value of the Workers AI token, for the app's CLOUDFLARE_AI_TOKEN.
output "app_workers_ai_token" {
  value     = cloudflare_account_token.app_workers_ai.value
  sensitive = true
}
