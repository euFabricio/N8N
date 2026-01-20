return workflow('github-ai-classifier', 'AI GitHub Issue Classifier')
  .add(
    trigger({
      type: 'n8n-nodes-base.githubTrigger',
      version: 1,
      config: {
        name: 'New GitHub Issue',
        parameters: {
          owner: { __rl: true, mode: 'list', value: placeholder('Repository owner/organization') },
          repository: { __rl: true, mode: 'list', value: placeholder('Repository name') },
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

Provide your response in the following JSON format:
{
  "category": "bug|feature|documentation|question|enhancement",
  "priority": "low|medium|high|critical",
  "labels": ["label1", "label2"],
  "suggestedAssignee": "username or null",
  "reasoning": "brief explanation"
}`,
          options: {
            systemMessage: 'You are a GitHub issue classifier. Analyze issues and categorize them accurately. Always respond with valid JSON only, no additional text.'
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o-mini',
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
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse AI Response',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Extract the AI response and parse JSON
const aiResponse = $input.first().output;

// Try to extract JSON from the response
let classification;
try {
  // If response is already an object
  if (typeof aiResponse === 'object') {
    classification = aiResponse;
  } else {
    // Try to parse as JSON string
    const jsonMatch = aiResponse.match(/\{[\\s\\S]*\\}/);
    if (jsonMatch) {
      classification = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error('No JSON found in response');
    }
  }
} catch (error) {
  // Fallback classification
  classification = {
    category: 'question',
    priority: 'medium',
    labels: ['needs-triage'],
    suggestedAssignee: null,
    reasoning: 'Failed to parse AI response'
  };
}

// Get the original issue data
const issue = $('New GitHub Issue').first().json.issue;

return [{
  json: {
    issueNumber: issue.number,
    classification: classification,
    labels: classification.labels || [],
    assignee: classification.suggestedAssignee
  }
}];`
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
        name: 'Update Issue Labels',
        parameters: {
          resource: 'issue',
          operation: 'edit',
          issueNumber: '={{ $json.issueNumber }}',
          editFields: {
            labels: '={{ $json.labels }}',
            assignees: '={{ $json.assignee ? [$json.assignee] : [] }}'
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
          body: `🤖 **AI Classification**\n\n**Category:** {{ $('Parse AI Response').first().json.classification.category }}\n**Priority:** {{ $('Parse AI Response').first().json.classification.priority }}\n**Labels:** {{ $('Parse AI Response').first().json.classification.labels.join(', ') }}\n\n**Reasoning:** {{ $('Parse AI Response').first().json.classification.reasoning }}`
        },
        credentials: {
          githubApi: newCredential('GitHub API')
        },
        position: [1440, 300]
      }
    })
  )
  .settings({
    timezone: 'UTC'
  });