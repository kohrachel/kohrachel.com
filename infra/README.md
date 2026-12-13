# Bluebook infrastructure

Terraform for the infrastructure bluebook runs on.

## Setup

1. Install Terraform: `brew install hashicorp/tap/terraform`
2. Export a Cloudflare API token with **Workers R2 Storage: Edit**:
   `export CLOUDFLARE_API_TOKEN="your-token"`
3. Copy `terraform.tfvars.example` to `terraform.tfvars` and fill it in.
4. Run `terraform init`.

## Use

```sh
terraform plan     # preview the changes
terraform apply    # make them
```

## Rules

- Don't commit `terraform.tfstate` or `terraform.tfvars`.
- Don't put tokens in `.tf` files.
- Don't run `terraform destroy`. It includes production.

## More

- [Layout](docs/layout.md): what each file is for and how to add a service
- [Importing](docs/importing.md): what to do when a resource already exists
- [Roadmap](docs/roadmap.md): what is managed here and what comes next
