# State

Terraform does not ask Cloudflare what exists. It compares the `.tf` files
with its state: a record of everything it has created. Whoever has no state
sees every resource as new.

The state lives in one shared place, the `bluebook-terraform-state` R2
bucket, so everyone's `terraform plan` agrees. `backend.tf` points Terraform
at it, and each person's `backend.hcl` holds their key to it.

## Rules

- The state contains secrets, such as generated token values. Treat access
  to the bucket like access to those secrets.
- Terraform locks the state during `apply`. If a run is interrupted and the
  lock stays, clear it with `terraform force-unlock <lock-id>`.
- Never edit or delete the state file by hand.

## Moving an existing local state into the bucket

Done once, by whoever holds `terraform.tfstate` on their machine:

```sh
terraform init -migrate-state -backend-config=backend.hcl
```

Answer `yes` when asked to copy the state. Afterwards `terraform plan` should
report no changes.
