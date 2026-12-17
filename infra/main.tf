provider "aws" {
  region = "us-east-1"

  # Applied to every resource this provider creates, so nothing has to repeat them.
  default_tags {
    tags = {
      project    = "ballot"
      managed-by = "terraform"
    }
  }
}
