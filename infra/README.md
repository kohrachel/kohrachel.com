# Bluebook infrastructure

Terraform for the infrastructure bluebook runs on.

## Setup

1. Install Terraform: `brew install hashicorp/tap/terraform`
2. Create a Cloudflare account API token with **Workers R2 Storage: Edit**
   and **Account API Tokens: Edit**.
3. Copy `terraform.tfvars.example` to `terraform.tfvars` and fill in the account ID and the token.
4. Create an R2 access key with **Object Read & Write** on `bluebook-terraform-state`.
5. Copy `backend.hcl.example` to `backend.hcl` and fill in that key.
6. Run `terraform init -backend-config=backend.hcl`.

Steps 1 to 6 are needed once per machine. After that, `terraform plan` needs nothing extra.

## Use

```sh
terraform plan     # preview the changes
terraform apply    # make them
```

Tokens and keys that Terraform creates are read with `terraform output`:

```sh
terraform output                                 # list every output
terraform output -raw app_workers_ai_dev_token   # print one value
```

## Rules

- Don't commit `terraform.tfvars` or `backend.hcl`.
- Secrets go in `terraform.tfvars`, never in `.tf` files.
- Don't run `terraform destroy`. It includes production.

## More

- [Layout](docs/layout.md): what each file is for and how to add a service
- [State](docs/state.md): where Terraform keeps its record, and how it is shared
- [Importing](docs/importing.md): what to do when a resource already exists
- [Roadmap](docs/roadmap.md): what is managed here and what comes next
