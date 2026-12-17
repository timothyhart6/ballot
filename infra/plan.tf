# The CloudFront flat-rate Free plan (ADR-0008): $0 a month, no overage charges.
# A CloudFront plan must cover exactly one distribution and exactly one WAF web ACL.

resource "aws_wafv2_web_acl" "site" {
  name  = "ballot-site"
  scope = "CLOUDFRONT" # web ACLs for CloudFront must live in us-east-1

  default_action {
    allow {}
  }

  # Blocks any single IP sending more than 1,000 requests in 5 minutes. A visitor
  # loading the page makes about 2 requests, so this only stops scripted floods.
  rule {
    name     = "rate-limit-per-ip"
    priority = 0

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit                 = 1000
        evaluation_window_sec = 300
        aggregate_key_type    = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "ballot-site-rate-limit"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "ballot-site"
    sampled_requests_enabled   = true
  }
}

resource "aws_pricingplanmanager_subscription" "site" {
  plan_family = "CloudFront"
  plan_tier   = "FREE"

  resource_arns = [
    aws_cloudfront_distribution.site.arn,
    aws_wafv2_web_acl.site.arn,
  ]
}
