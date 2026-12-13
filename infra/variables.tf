# Declares inputs. Their values are set in terraform.tfvars.

# The ID of the Cloudflare account that owns the resources.
variable "cloudflare_account_id" {
  type = string
}

# The API token Terraform uses to manage Cloudflare. Marked sensitive so it is hidden in output.
variable "cloudflare_api_token" {
  type      = string
  sensitive = true
}
