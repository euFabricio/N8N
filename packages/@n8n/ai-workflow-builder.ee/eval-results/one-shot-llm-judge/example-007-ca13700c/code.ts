return workflow('github-ai-labeler', 'AI GitHub Issue Labeler')
  .add(
    trigger({
      type: 'n8n-nodes-base.githubTrigger',
      version: 1,
      config: {
        name: 'New GitHub Issue',
        parameters: {
          owner: { __rl: true, mode: 'list', value: placeholder('GitHub repository owner/organization') },
          repository: { __rl: true, mode: 'list', value: placeholder('GitHub repository name') },
          events: ['issues']
        },
        credentials: {
          githubApi: newCredential('GitHub API')
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: '@n8n/n8n-nodes-langchain.agent',
      version: 3.1,
      config: {
        name: 'Classify Issue',
        parameters: {
          text: `Analyze this GitHub issue and classify it:

Title: {{ $json.issue.title }}
Body: {{ $json.issue.body }}

Based on the content, provide:
1. Appropriate labels (choose from: bug, feature, documentation, enhancement, question, help-wanted, good-first-issue)
2. Suggested assignee username (if you can determine from context, otherwise say "none")

Respond in this exact JSON format:
{
  "labels": ["label1", "label2"],
  "assignee": "username or none"
}`,
          options: {
            systemMessage: 'You are a GitHub issue classifier. Analyze issue content and suggest appropriate labels and assignees. Always respond with valid JSON only, no additional text.'
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          })
        },
        position: [540, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Parse AI Response',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'classification',
                name: 'classification',
                value: '={{ JSON.parse($json.output) }}',
                type: 'object'
              },
              {
                id: 'issueNumber',
                name: 'issueNumber',
                value: '={{ $(\'New GitHub Issue\').item.json.issue.number }}',
                type: 'number'
              },
              {
                id: 'labels',
                name: 'labels',
                value: '={{ JSON.parse($json.output).labels }}',
                type: 'array'
              },
              {
                id: 'assignee',
                name: 'assignee',
                value: '={{ JSON.parse($json.output).assignee }}',
                type: 'string'
              }
            ]
          }
        },
        position: [840, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.github',
      version: 1.1,
      config: {
        name: 'Update Issue with Labels',
        parameters: {
          resource: 'issue',
          operation: 'edit',
          issueNumber: '={{ $json.issueNumber }}',
          editFields: {
            labels: '={{ $json.labels }}',
            assignees: '={{ $json.assignee !== "none" ? [$json.assignee] : [] }}'
          }
        },
        credentials: {
          githubApi: newCredential('GitHub API')
        },
        position: [1140, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.github',
      version: 1.1,
      config: {
        name: 'Add Classification Comment',
        parameters: {
          resource: 'issue',
          operation: 'createComment',
          issueNumber: '={{ $json.issueNumber }}',
          body: '🤖 **AI Classification Complete**\n\n**Labels Applied:** {{ $json.labels.join(", ") }}\n**Assignee:** {{ $json.assignee === "none" ? "Not assigned" : "@" + $json.assignee }}'
        },
        credentials: {
          githubApi: newCredential('GitHub API')
        },
        position: [1440, 300]
      }
    })
  )
  .add(
    sticky(
      '## 🤖 AI-Powered GitHub Issue Labeler\n\nThis workflow automatically:\n1. Triggers when new issues are created\n2. Uses GPT-4 to analyze issue content\n3. Suggests appropriate labels and assignee\n4. Updates the issue automatically\n5. Adds a comment with classification details',
      {
        color: 5,
        position: [80, 80],
        width: 400,
        height: 180
      }
    )
  );