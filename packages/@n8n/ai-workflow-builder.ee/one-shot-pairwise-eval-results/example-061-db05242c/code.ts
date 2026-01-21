return workflow('asana-snowflake-enrichment', 'Asana Ticket Enrichment from Snowflake')
  .add(
    trigger({
      type: 'n8n-nodes-base.asanaTrigger',
      version: 1,
      config: {
        name: 'New Asana Task',
        parameters: {
          resource: placeholder('Asana Project or Task ID to monitor'),
          workspace: placeholder('Asana Workspace ID')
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
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Analyze Missing Data',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Analyze the Asana task to identify missing fields
const task = $input.item.json;

// Define required fields to check
const requiredFields = ['assignee', 'due_at', 'notes', 'custom_fields'];
const missingFields = [];
const searchCriteria = {};

// Check which fields are missing or empty
if (!task.assignee || !task.assignee.gid) {
  missingFields.push('assignee');
}

if (!task.due_at) {
  missingFields.push('due_date');
}

if (!task.notes || task.notes.trim() === '') {
  missingFields.push('description');
}

// Check custom fields
if (task.custom_fields && task.custom_fields.length > 0) {
  task.custom_fields.forEach(field => {
    if (!field.enum_value && !field.number_value && !field.text_value) {
      missingFields.push(field.name);
    }
  });
}

// Extract task name/ID for Snowflake search
if (task.name) {
  searchCriteria.task_name = task.name;
}
if (task.gid) {
  searchCriteria.task_id = task.gid;
}

return {
  json: {
    taskId: task.gid,
    taskName: task.name,
    missingFields: missingFields,
    hasMissingData: missingFields.length > 0,
    searchCriteria: searchCriteria,
    originalTask: task
  }
};`
        },
        position: [540, 300]
      }
    })
  )
  .then(
    ifBranch(
      [
        // True branch: Missing data found - query Snowflake
        node({
          type: 'n8n-nodes-base.snowflake',
          version: 1,
          config: {
            name: 'Query Snowflake for Missing Data',
            parameters: {
              operation: 'executeQuery',
              query: `-- Query to find missing task data\n-- Customize this query based on your Snowflake schema\nSELECT \n  task_id,\n  assignee_email,\n  due_date,\n  description,\n  priority,\n  customer_name,\n  project_code\nFROM tasks_data\nWHERE task_name LIKE '%' || '={{ $json.taskName }}' || '%'\n   OR task_id = '={{ $json.taskId }}'\nLIMIT 1;`
            },
            credentials: {
              snowflake: newCredential('Snowflake Account')
            },
            position: [1040, 200]
          }
        })
          .then(
            node({
              type: 'n8n-nodes-base.code',
              version: 2,
              config: {
                name: 'Prepare Update Data',
                parameters: {
                  mode: 'runOnceForEachItem',
                  jsCode: `// Merge Snowflake data with original task info\nconst snowflakeData = $input.item.json;\nconst originalTask = $('Analyze Missing Data').item.json.originalTask;\nconst missingFields = $('Analyze Missing Data').item.json.missingFields;\n\n// Build update object based on what was found\nconst updateData = {\n  taskId: $('Analyze Missing Data').item.json.taskId\n};\n\n// Map Snowflake fields to Asana fields\nif (missingFields.includes('description') && snowflakeData.description) {\n  updateData.notes = snowflakeData.description;\n}\n\nif (missingFields.includes('due_date') && snowflakeData.due_date) {\n  updateData.due_at = snowflakeData.due_date;\n}\n\n// Add custom fields if available\nif (snowflakeData.priority) {\n  updateData.priority = snowflakeData.priority;\n}\n\nif (snowflakeData.customer_name) {\n  updateData.customer_name = snowflakeData.customer_name;\n}\n\nif (snowflakeData.project_code) {\n  updateData.project_code = snowflakeData.project_code;\n}\n\nreturn {\n  json: updateData\n};`
                },
                position: [1340, 200]
              }
            })
          )
          .then(
            node({
              type: 'n8n-nodes-base.asana',
              version: 1,
              config: {
                name: 'Update Asana Task',
                parameters: {
                  resource: 'task',
                  operation: 'update',
                  id: '={{ $json.taskId }}',
                  otherProperties: {
                    notes: '={{ $json.notes }}',
                    due_at: '={{ $json.due_at }}'
                  }
                },
                credentials: {
                  asanaApi: newCredential('Asana API')
                },
                position: [1640, 200]
              }
            })
          )
          .then(
            node({
              type: 'n8n-nodes-base.asana',
              version: 1,
              config: {
                name: 'Add Comment to Task',
                parameters: {
                  resource: 'taskComment',
                  operation: 'add',
                  id: '={{ $json.gid }}',
                  isTextHtml: false,
                  text: '✅ Task enriched with data from Snowflake. Missing information has been added automatically.'
                },
                credentials: {
                  asanaApi: newCredential('Asana API')
                },
                position: [1940, 200]
              }
            })
          ),
        // False branch: No missing data
        node({
          type: 'n8n-nodes-base.noOp',
          version: 1,
          config: {
            name: 'Task Complete - No Action Needed',
            position: [1040, 400]
          }
        })
      ],
      {
        name: 'Check if Data Missing',
        version: 2.3,
        parameters: {
          conditions: {
            conditions: [
              {
                leftValue: '={{ $json.hasMissingData }}',
                rightValue: true,
                operator: { type: 'boolean', operation: 'equals' }
              }
            ]
          }
        },
        position: [840, 300]
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all'
  });