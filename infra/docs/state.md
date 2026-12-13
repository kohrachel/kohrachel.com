# State

## What it is

Terraform keeps a list of everything it has created. That list is the state.

`terraform plan` compares the `.tf` files with the state. It does not look at
Cloudflare. With no state, Terraform thinks nothing exists and plans to
create everything again.

## Where it lives

In one file, in the `bluebook-terraform-state` R2 bucket. Everyone reads the
same file, so everyone's plan agrees.

| File | What it does |
| --- | --- |
| `backend.tf` | Says which bucket holds the state |
| `backend.hcl` | Holds your key to that bucket. Gitignored. |

## Rules

- The state contains secrets. Anyone with a key to the bucket can read them.
- Don't edit or delete the state by hand.

## If the state is locked

Terraform locks the state while someone runs `apply`. If that run crashes,
the lock stays.

1. Check that nobody is running `apply`.
2. Run `terraform force-unlock <lock-id>`. The error message shows the ID.
