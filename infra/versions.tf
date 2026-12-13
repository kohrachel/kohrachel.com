# Pins the version of Terraform and of each provider (a plugin for one service).
terraform {
  required_version = ">= 1.10" # state locking in backend.tf needs 1.10

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30" # 5.30 or newer, but not 6
    }
  }
}
