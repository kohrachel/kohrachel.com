# Tells Terraform where to keep its state: the record of what it has created.
terraform {
  # Stores the state in the bluebook-terraform-state R2 bucket, through R2's S3-compatible API.
  backend "s3" {
    bucket = "bluebook-terraform-state"
    key    = "terraform.tfstate"

    # The account's R2 address. The account ID is an identifier, not a secret.
    endpoints = {
      s3 = "https://d287f7776cd98d2d64fc17884d651f7b.r2.cloudflarestorage.com"
    }

    # R2 has one region, named "auto".
    region = "auto"

    # Locks the state while someone runs apply, so two people cannot change it at once.
    use_lockfile = true

    # Turns off checks that only make sense on AWS.
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
  }
}
