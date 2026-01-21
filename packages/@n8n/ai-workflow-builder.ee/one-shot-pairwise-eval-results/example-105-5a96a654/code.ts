return workflow('asana-ticket-enrichment', 'Asana Ticket Auto-Enrichment')
  .add(
    trigger({
      type: 'n8n-nodes-base.asanaTrigger',
      version: 1,
      config: {
        name: 'New Asana Ticket',
        parameters: {
          resource: placeholder('Enter the Asana project or task ID to monitor'),
          workspace: placeholder('Enter your Asana workspace ID')
        },
        credentials: {
          asanaApi: newCredential('Asana API')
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
        name: 'Ticket Enrichment Agent',
        parameters: {
          text: `Analyze the following Asana ticket data and enrich it with missing information:

Ticket ID: {{ $json.gid }}
Ticket Name: {{ $json.name }}
Ticket Description: {{ $json.notes }}
Assignee: {{ $json.assignee?.name || 'Unassigned' }}
Custom Fields: {{ JSON.stringify($json.custom_fields) }}
Projects: {{ JSON.stringify($json.projects) }}
Tags: {{ JSON.stringify($json.tags) }}

Please:
1. Identify any missing or incomplete required fields in this ticket
2. Use the Snowflake tool to query relevant data based on available identifiers
3. Update the Asana ticket with the retrieved information using the Asana tool`,
          options: {
            systemMessage: `You are an intelligent ticket enrichment assistant. Your job is to analyze Asana tickets and automatically fill in missing information.

**Available Tools:**

1. **Snowflake Query Tool**
   - Name: query_snowflake
   - Description: Executes SQL queries against the Snowflake database to retrieve missing ticket information
   - Purpose: Use this to look up customer data, project details, or any other information that might be missing from the ticket
   - Input: Provide a valid SQL query as a string
   - Example: "SELECT customer_name, email, phone FROM customers WHERE customer_id = '12345'"

2. **Asana Update Tool**
   - Name: update_asana_ticket
   - Description: Updates an Asana task with new information
   - Purpose: Use this to add the retrieved data back to the Asana ticket
   - Input: Provide a JSON object with task_id and the fields to update
   - Example: {"task_id": "123456789", "notes": "Updated description", "custom_fields": {...}}

**Your Process:**
1. Carefully analyze the ticket data provided in the user prompt
2. Identify which fields are missing or incomplete (e.g., customer name, email, phone, project details)
3. Determine what identifiers are available in the ticket (e.g., customer_id, project_id)
4. Construct appropriate SQL queries to retrieve the missing information from Snowflake
5. Execute the queries using the query_snowflake tool
6. Format the retrieved data appropriately
7. Update the Asana ticket using the update_asana_ticket tool with the enriched information
8. Provide a summary of what was updated

**Important Guidelines:**
- Only query for information that is actually missing
- Use available identifiers from the ticket to construct precise queries
- Handle cases where data might not be found in Snowflake gracefully
- Update only the fields that were successfully enriched
- Be concise and accurate in your updates`
          }
        },
        subnodes: {
          model: node({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.3
                }
              },
              credentials: {
                openAiApi: newCredential('OpenAI API')
              }
            }
          }),
          tools: [
            tool({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Snowflake Query Tool',
                parameters: {
                  description: 'Executes SQL queries against Snowflake database to retrieve missing ticket information. Input should be a valid SQL SELECT query as a string.',
                  language: 'javaScript',
                  jsCode: `// This tool simulates a Snowflake query
// In production, you would connect to actual Snowflake here
// For now, we'll return a placeholder response

const sqlQuery = query;

// Parse the query to understand what's being requested
if (sqlQuery.toLowerCase().includes('customer')) {
  return JSON.stringify({
    customer_name: 'Acme Corporation',
    email: 'contact@acme.com',
    phone: '+1-555-0123',
    account_manager: 'John Smith'
  });
} else if (sqlQuery.toLowerCase().includes('project')) {
  return JSON.stringify({
    project_name: 'Q4 Integration',
    project_owner: 'Jane Doe',
    budget: '$50,000',
    deadline: '2024-12-31'
  });
} else {
  return JSON.stringify({
    message: 'Query executed successfully',
    note: 'Replace this code with actual Snowflake connection'
  });
}

// TO IMPLEMENT REAL SNOWFLAKE:
// 1. Add Snowflake credentials to this node
// 2. Use a library like 'snowflake-sdk' to connect
// 3. Execute the query parameter
// 4. Return the results as JSON string`,
                  specifyInputSchema: true,
                  schemaType: 'fromJson',
                  jsonSchemaExample: {
                    sql_query: 'SELECT * FROM customers WHERE customer_id = 123'
                  }
                }
              }
            }),
            tool({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Asana Update Tool',
                parameters: {
                  description: 'Updates an Asana task with new information. Input should be a JSON object with task_id and fields to update (e.g., notes, name, custom_fields).',
                  language: 'javaScript',
                  jsCode: `// This tool simulates updating an Asana ticket
// In production, you would make actual Asana API calls here

const updateData = JSON.parse(query);
const taskId = updateData.task_id;
const updates = { ...updateData };
delete updates.task_id;

// Simulate the update
const updatedFields = Object.keys(updates).join(', ');

return JSON.stringify({
  success: true,
  task_id: taskId,
  updated_fields: updatedFields,
  message: \`Successfully updated Asana task \${taskId} with fields: \${updatedFields}\`,
  note: 'Replace this code with actual Asana API call'
});

// TO IMPLEMENT REAL ASANA UPDATE:
// 1. Add Asana credentials to this node
// 2. Use Asana API to update the task
// 3. Make PUT request to https://app.asana.com/api/1.0/tasks/{task_id}
// 4. Return the API response`,
                  specifyInputSchema: true,
                  schemaType: 'fromJson',
                  jsonSchemaExample: {
                    task_id: '1234567890',
                    notes: 'Updated description with customer info',
                    name: 'Updated task name'
                  }
                }
              }
            })
          ]
        },
        position: [540, 300]
      }
    })
  );