return workflow('asana-ticket-enrichment', 'Asana Ticket Auto-Enrichment')
  .add(
    trigger({
      type: 'n8n-nodes-base.asanaTrigger',
      version: 1,
      config: {
        name: 'New Asana Ticket',
        parameters: {
          resource: placeholder('Asana Project or Task ID to monitor')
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
          text: `Analyze this Asana ticket and enrich it with missing information:

Ticket Data:
{{ JSON.stringify($json, null, 2) }}

Please:
1. Identify any missing or incomplete fields in the ticket
2. Use the Snowflake Query Tool to retrieve missing information based on available identifiers (e.g., customer_id, project_id, ticket_id)
3. Use the Update Asana Task Tool to update the ticket with the retrieved data

Be thorough and ensure all critical fields are populated.`,
          options: {
            systemMessage: `You are an intelligent ticket enrichment assistant with access to two powerful tools:

**Snowflake Query Tool**
- Name: query_snowflake
- Description: Executes SQL queries against the Snowflake database to retrieve missing ticket information
- Purpose: Use this to fetch customer details, project information, historical data, or any other relevant information based on ticket identifiers
- Input: Provide a valid SQL query string
- Example: "SELECT customer_name, email, phone FROM customers WHERE customer_id = '12345'"

**Update Asana Task Tool**
- Name: update_asana_task
- Description: Updates an Asana task with new information
- Purpose: Use this to add the retrieved information back to the Asana ticket
- Input: Provide the task ID and the fields to update as a JSON object
- Example: {"taskId": "123456789", "notes": "Customer: John Doe, Email: john@example.com"}

Your workflow:
1. Analyze the incoming ticket data to identify missing fields (e.g., customer name, contact info, project details)
2. Construct appropriate SQL queries to retrieve the missing data from Snowflake
3. Execute the queries using the Snowflake Query Tool
4. Format the retrieved data appropriately
5. Update the Asana task using the Update Asana Task Tool with the enriched information

Always verify that you have the necessary identifiers before querying, and handle cases where data might not be found gracefully.`
          }
        },
        subnodes: {
          model: languageModel({
            type: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
            version: 1.3,
            config: {
              name: 'OpenAI GPT-4',
              parameters: {
                model: 'gpt-4o',
                options: {
                  temperature: 0.2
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
                  description: 'Executes SQL queries against Snowflake database to retrieve missing ticket information. Input should be a valid SQL query string.',
                  language: 'javaScript',
                  jsCode: `// This tool executes Snowflake queries
// The 'query' parameter contains the SQL query from the AI

const axios = require('axios');

// In a real implementation, you would:
// 1. Connect to Snowflake using credentials
// 2. Execute the SQL query
// 3. Return the results

// For this example, we'll return a placeholder response
// Replace this with actual Snowflake API call

const sqlQuery = query;

// Placeholder: In production, execute actual Snowflake query here
// Example using n8n's $http or axios:
// const result = await $http.request({
//   method: 'POST',
//   url: 'https://your-snowflake-instance.snowflakecomputing.com/api/v2/statements',
//   headers: { 'Authorization': 'Bearer YOUR_TOKEN' },
//   body: { statement: sqlQuery }
// });

return \`Query executed: \${sqlQuery}\\n\\nNote: This is a placeholder. Configure Snowflake credentials and connection in production.\\n\\nExample result: { customer_name: 'John Doe', email: 'john@example.com', phone: '+1-555-0123' }\`;
`,
                  specifyInputSchema: true,
                  schemaType: 'manual',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      query: {
                        type: 'string',
                        description: 'SQL query to execute against Snowflake database'
                      }
                    },
                    required: ['query']
                  }
                }
              }
            }),
            tool({
              type: '@n8n/n8n-nodes-langchain.toolCode',
              version: 1.3,
              config: {
                name: 'Update Asana Task Tool',
                parameters: {
                  description: 'Updates an Asana task with new information. Input should be a JSON object with taskId and fields to update (e.g., notes, name, custom_fields).',
                  language: 'javaScript',
                  jsCode: `// This tool updates Asana tasks
// The 'query' parameter contains the update instructions from the AI

const axios = require('axios');

// Parse the input (should be JSON with taskId and update fields)
let updateData;
try {
  updateData = JSON.parse(query);
} catch (e) {
  return 'Error: Input must be valid JSON with taskId and update fields';
}

const { taskId, ...updateFields } = updateData;

if (!taskId) {
  return 'Error: taskId is required';
}

// In a real implementation, you would:
// 1. Use Asana API credentials
// 2. Make API call to update the task
// 3. Return success/failure

// Placeholder: In production, make actual Asana API call here
// Example:
// const result = await $http.request({
//   method: 'PUT',
//   url: \`https://app.asana.com/api/1.0/tasks/\${taskId}\`,
//   headers: { 'Authorization': 'Bearer YOUR_ASANA_TOKEN' },
//   body: { data: updateFields }
// });

return \`Task \${taskId} would be updated with: \${JSON.stringify(updateFields, null, 2)}\\n\\nNote: This is a placeholder. Configure Asana API credentials in production to actually update tasks.\`;
`,
                  specifyInputSchema: true,
                  schemaType: 'manual',
                  inputSchema: {
                    type: 'object',
                    properties: {
                      query: {
                        type: 'string',
                        description: 'JSON string containing taskId and fields to update (e.g., {"taskId": "123", "notes": "Updated info", "name": "New title"})'
                      }
                    },
                    required: ['query']
                  }
                }
              }
            })
          ]
        },
        position: [540, 300]
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });