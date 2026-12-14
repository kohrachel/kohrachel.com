# R2 bucket for audio in local development and previews.
resource "cloudflare_r2_bucket" "audio_dev" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-audio-dev"
}

# R2 bucket for audio in production.
resource "cloudflare_r2_bucket" "audio_prod" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-audio-prod"
}

# R2 bucket that holds Terraform's own state file. Shared by every environment.
resource "cloudflare_r2_bucket" "terraform_state" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-terraform-state"

  # Makes Terraform refuse to delete this bucket, since losing the state loses track of everything.
  lifecycle {
    prevent_destroy = true
  }
}

# Sets up CORS so that pages on localhost can PUT and GET objects in the dev bucket.
resource "cloudflare_r2_bucket_cors" "audio_dev" {
  account_id  = var.cloudflare_account_id
  bucket_name = cloudflare_r2_bucket.audio_dev.name

  rules = [{
    allowed = {
      origins = ["http://localhost:3000"]
      methods = ["PUT", "GET"]
      headers = ["Content-Type"]
    }
  }]
}

# Sets up CORS so that pages on the production site can PUT and GET objects in the prod bucket.
resource "cloudflare_r2_bucket_cors" "audio_prod" {
  account_id  = var.cloudflare_account_id
  bucket_name = cloudflare_r2_bucket.audio_prod.name

  rules = [{
    allowed = {
      origins = ["https://bluebook.kohrachel.com"]
      methods = ["PUT", "GET"]
      headers = ["Content-Type"]
    }
  }]
}

# Looks up every permission a token can be given, so permissions can be named instead of copied as IDs.
data "cloudflare_account_api_token_permission_groups_list" "all" {
  account_id = var.cloudflare_account_id
}

locals {
  # Maps each permission's name to its ID, for example "Workers AI Read".
  cloudflare_permission_ids = {
    for group in data.cloudflare_account_api_token_permission_groups_list.all.result :
    group.name => group.id...
  }
}

# API token the app uses to call Workers AI in local development and previews.
resource "cloudflare_account_token" "app_workers_ai_dev" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-app-workers-ai-dev"

  policies = [{
    effect = "allow"
    permission_groups = [
      { id = local.cloudflare_permission_ids["Workers AI Read"][0] },
      { id = local.cloudflare_permission_ids["Workers AI Write"][0] },
    ]
    # Limits the token to this one account.
    resources = jsonencode({
      "com.cloudflare.api.account.${var.cloudflare_account_id}" = "*"
    })
  }]
}

# API token the app uses to call Workers AI in production.
resource "cloudflare_account_token" "app_workers_ai_prod" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-app-workers-ai-prod"

  policies = [{
    effect = "allow"
    permission_groups = [
      { id = local.cloudflare_permission_ids["Workers AI Read"][0] },
      { id = local.cloudflare_permission_ids["Workers AI Write"][0] },
    ]
    # Limits the token to this one account.
    resources = jsonencode({
      "com.cloudflare.api.account.${var.cloudflare_account_id}" = "*"
    })
  }]
}

# API token the app uses to read and write objects in the dev audio bucket. It doubles as an R2 access key.
resource "cloudflare_account_token" "app_r2_dev" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-app-r2-dev"

  policies = [{
    effect = "allow"
    permission_groups = [
      { id = local.cloudflare_permission_ids["Workers R2 Storage Bucket Item Write"][0] },
    ]
    # Limits the token to the dev audio bucket.
    resources = jsonencode({
      "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${cloudflare_r2_bucket.audio_dev.name}" = "*"
    })
  }]
}

# API token the app uses to read and write objects in the prod audio bucket. It doubles as an R2 access key.
resource "cloudflare_account_token" "app_r2_prod" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-app-r2-prod"

  policies = [{
    effect = "allow"
    permission_groups = [
      { id = local.cloudflare_permission_ids["Workers R2 Storage Bucket Item Write"][0] },
    ]
    # Limits the token to the prod audio bucket.
    resources = jsonencode({
      "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${cloudflare_r2_bucket.audio_prod.name}" = "*"
    })
  }]
}
