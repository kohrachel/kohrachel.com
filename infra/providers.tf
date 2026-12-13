# Configures each provider. Credentials come from variables set in terraform.tfvars.

# Authenticates with the token in cloudflare_api_token.
provider "cloudflare" {
  api_token = var.cloudflare_api_token
}
