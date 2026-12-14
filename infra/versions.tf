terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }

  # State lives in a bucket created once by hand (see infra/README.md); Terraform can't
  # create the bucket that holds its own state. The name has a random suffix because S3
  # bucket names are global, and so the repo doesn't publish the AWS account ID.
  backend "s3" {
    bucket       = "ballot-tfstate-19082917"
    key          = "site/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
