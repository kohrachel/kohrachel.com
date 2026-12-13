# Importing

If a resource was created by hand, `terraform apply` fails with "already
exists". Import it first, so Terraform manages the existing one.

```sh
terraform import cloudflare_r2_bucket.audio_dev  '<account_id>/bluebook-audio-dev/default'
terraform import cloudflare_r2_bucket.audio_prod '<account_id>/bluebook-audio-prod/default'
```

CORS rules can't be imported. `apply` replaces any rule set by hand with the
one in `cloudflare.tf`.
