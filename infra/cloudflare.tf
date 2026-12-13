# R2 bucket for audio in local development and previews.
resource "cloudflare_r2_bucket" "audio_dev" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-audio-dev"
}

# R2 bucket for audio on the live site.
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

# Sets up CORS so that pages on the live site can PUT and GET objects in the prod bucket.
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
