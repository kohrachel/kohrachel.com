# R2 bucket for audio in local development and previews.
resource "cloudflare_r2_bucket" "dev" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-audio-dev"
}

# R2 bucket for audio on the live site.
resource "cloudflare_r2_bucket" "prod" {
  account_id = var.cloudflare_account_id
  name       = "bluebook-audio"
}

# Sets up CORS so that pages on localhost can PUT and GET objects in the dev bucket.
resource "cloudflare_r2_bucket_cors" "dev" {
  account_id  = var.cloudflare_account_id
  bucket_name = cloudflare_r2_bucket.dev.name

  rules = [{
    allowed = {
      origins = ["http://localhost:3000"]
      methods = ["PUT", "GET"]
      headers = ["Content-Type"]
    }
  }]
}

# Sets up CORS so that pages on the live site can PUT and GET objects in the prod bucket.
resource "cloudflare_r2_bucket_cors" "prod" {
  account_id  = var.cloudflare_account_id
  bucket_name = cloudflare_r2_bucket.prod.name

  rules = [{
    allowed = {
      origins = ["https://bluebook.kohrachel.com"]
      methods = ["PUT", "GET"]
      headers = ["Content-Type"]
    }
  }]
}
