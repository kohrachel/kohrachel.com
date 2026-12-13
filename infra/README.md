# Bluebook infrastructure

Terraform for the infrastructure bluebook runs on.

## Setup

1. Install Terraform: `brew install hashicorp/tap/terraform`
2. Create a Cloudflare account API token with **Workers R2 Storage: Edit**.
3. Copy `.env.example` to `.env` and put the token in it.
4. Copy `terraform.tfvars.example` to `terraform.tfvars` and fill it in.
5. Run `source .env`, then `terraform init`.

Run `source .env` again in each new terminal window.

## Use

```sh
terraform plan     # preview the changes
terraform apply    # make them
```

## Rules

- Don't commit `terraform.tfstate`, `terraform.tfvars` or `.env`.
- Tokens go in `.env`, never in `.tf` files.
- Don't run `terraform destroy`. It includes production.

## More

- [Layout](docs/layout.md): what each file is for and how to add a service
- [Importing](docs/importing.md): what to do when a resource already exists
- [Roadmap](docs/roadmap.md): what is managed here and what comes next
