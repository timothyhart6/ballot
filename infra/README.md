# Infrastructure

Terraform for hosting the site on S3 and CloudFront (ADR-0008). Applied by hand from a
laptop; CI only deploys the built site.

## Credentials

Run Terraform with the `ballot` AWS CLI profile, never the default one:

```powershell
$env:AWS_PROFILE = "ballot"
```

## One-time bootstrap: the state bucket

Terraform stores its state in an S3 bucket, which has to exist before `terraform init`.
Create it once:

```powershell
aws s3api create-bucket --bucket ballot-tfstate-19082917 --region us-east-1
aws s3api put-bucket-versioning --bucket ballot-tfstate-19082917 --versioning-configuration Status=Enabled
aws s3api put-public-access-block --bucket ballot-tfstate-19082917 --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-tagging --bucket ballot-tfstate-19082917 --tagging 'TagSet=[{Key=project,Value=ballot},{Key=managed-by,Value=manual}]'
```

Versioning keeps old copies of the state file, so a bad apply can be recovered from.

## Everyday use

```powershell
cd infra
terraform init      # once per machine, or after changing providers
terraform plan      # show what would change
terraform apply     # make the changes, after reviewing the plan
```
