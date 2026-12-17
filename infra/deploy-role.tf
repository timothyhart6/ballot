# Lets GitHub Actions deploy the site without stored AWS keys (ADR-0008). GitHub issues
# each workflow run a short-lived signed token; AWS trusts GitHub's OIDC provider and
# exchanges that token for temporary credentials for the role below.

# One per AWS account for this URL. If another project in this account ever needs
# GitHub OIDC, it shares this provider rather than creating its own.
resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

locals {
  # This repo uses GitHub's immutable subject format (owner and repo IDs included), so
  # renaming or transferring the repo can't let a different repo match. Checked with
  # GET /repos/timothyhart6/ballot/actions/oidc/customization/sub.
  github_main_branch_subject = "repo:timothyhart6@16295482/ballot@1348935274:ref:refs/heads/main"
}

# Who may assume the role: only workflow runs from this repo's main branch.
data "aws_iam_policy_document" "github_deploy_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [local.github_main_branch_subject]
    }
  }
}

resource "aws_iam_role" "github_deploy" {
  name               = "ballot-github-deploy"
  description        = "Assumed by GitHub Actions on main to deploy the ballot site"
  assume_role_policy = data.aws_iam_policy_document.github_deploy_trust.json
}

# What the role may do once assumed: replace the site's files and clear the CDN cache.
data "aws_iam_policy_document" "github_deploy_permissions" {
  statement {
    sid       = "ListSiteBucket"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.site.arn]
  }

  statement {
    sid       = "WriteSiteObjects"
    actions   = ["s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.site.arn}/*"]
  }

  statement {
    sid       = "InvalidateSiteCache"
    actions   = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"]
    resources = [aws_cloudfront_distribution.site.arn]
  }
}

resource "aws_iam_role_policy" "github_deploy" {
  name   = "deploy-site"
  role   = aws_iam_role.github_deploy.id
  policy = data.aws_iam_policy_document.github_deploy_permissions.json
}
