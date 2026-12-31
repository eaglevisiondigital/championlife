#!/usr/bin/env bash
set -eu
preview="https://deploy-preview-${PR_NUMBER}--championlifechurch.netlify.app"
for attempt in {1..45}; do
  status=$(gh api "repos/${GITHUB_REPOSITORY}/commits/${HEAD_SHA}/status" --jq \
    '.statuses[] | select(.context == "netlify/championlifechurch/deploy-preview") | [.state, .target_url] | @tsv')
  if [[ "$status" == success$'\t'"$preview" || "$status" == success$'\t'"$preview/"* ]]; then
    deploy=$(gh api "repos/${GITHUB_REPOSITORY}/commits/${HEAD_SHA}/check-runs" --jq \
      '.check_runs[] | select(.app.slug == "netlify" and .name == "Header rules - championlifechurch" and .conclusion == "success") | .details_url' | head -1)
    if [[ "$deploy" =~ ^https://app\.netlify\.com/projects/championlifechurch/deploys/([[:xdigit:]]{24})$ ]]; then
      echo "url=https://${BASH_REMATCH[1]}--championlifechurch.netlify.app" >> "$GITHUB_OUTPUT"
      echo "alias=$preview" >> "$GITHUB_OUTPUT"
      exit 0
    fi
  fi
  if [[ "$status" == failure$'\t'* || "$status" == error$'\t'* ]]; then
    echo 'Netlify reported a failed Deploy Preview for this commit.' >&2
    exit 1
  fi
  sleep 10
done
echo 'Netlify did not provide a ready Deploy Preview for this commit.' >&2
exit 1
