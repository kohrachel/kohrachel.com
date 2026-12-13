# Bluebook infrastructure

Terraform for the infrastructure bluebook runs on.

## Setup

1. Install Terraform: `brew install hashicorp/tap/terraform`
2. Create a Cloudflare account API token with **Workers R2 Storage: Edit**
   and **Account API Tokens: Edit**.
3. Copy `terraform.tfvars.example` to `terraform.tfvars` and fill in the account ID and the token.
4. Run `terraform init`.

## Use

```sh
terraform plan     # preview the changes
terraform apply    # make them
```

Tokens that Terraform creates are read with `terraform output`:

```sh
terraform output -raw app_workers_ai_dev_token
```

## Rules

- Don't commit `terraform.tfstate` or `terraform.tfvars`. Both hold secrets.
- Secrets go in `terraform.tfvars`, never in `.tf` files.
- Don't run `terraform destroy`. It includes production.

## More

- [Layout](docs/layout.md): what each file is for and how to add a service
- [Importing](docs/importing.md): what to do when a resource already exists
- [Roadmap](docs/roadmap.md): what is managed here and what comes next
