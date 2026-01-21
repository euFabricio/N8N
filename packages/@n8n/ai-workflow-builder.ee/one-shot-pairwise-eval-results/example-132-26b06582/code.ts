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
          jsCode: `// Analyze the task to identify missing fields
const task = $input.item.json;

// Define required fields for a complete ticket
const requiredFields = ['assignee', 'due_at', 'notes', 'custom_fields'];
const missingFields = [];
const missingData = {};

// Check for missing assignee
if (!task.assignee || !task.assignee.gid) {
  missingFields.push('assignee');
  missingData.assignee = null;
}

// Check for missing due date
if (!task.due_at) {
  missingFields.push('due_at');
  missingData.due_at = null;
}

// Check for missing notes/description
if (!task.notes || task.notes.trim() === '') {
  missingFields.push('notes');
  missingData.notes = null;
}

// Check for empty custom fields
if (!task.custom_fields || task.custom_fields.length === 0) {
  missingFields.push('custom_fields');
  missingData.custom_fields = [];
}

return {
  json: {
    taskId: task.gid,
    taskName: task.name,
    hasMissingData: missingFields.length > 0,
    missingFields: missingFields,
    missingData: missingData,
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
              query: `-- Query to find related data based on task name or ID\nSELECT \n  assignee_email,\n  due_date,\n  description,\n  priority,\n  customer_name,\n  ticket_type\nFROM tickets_metadata\nWHERE task_name LIKE '%{{ $json.taskName }}%'\n  OR task_id = '{{ $json.taskId }}'\nLIMIT 1;`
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
                jsCode: `// Merge Snowflake data with task info
const snowflakeData = $input.item.json;
const taskData = $('Analyze Missing Data').item.json;

// Build update object with found data
const updateFields = {};

if (taskData.missingFields.includes('notes') && snowflakeData.description) {
  updateFields.notes = snowflakeData.description;
}

if (taskData.missingFields.includes('due_at') && snowflakeData.due_date) {
  updateFields.due_at = snowflakeData.due_date;
}

// Prepare custom fields data
const customFieldsText = [];
if (snowflakeData.priority) {
  customFieldsText.push(\`Priority: \${snowflakeData.priority}\`);
}
if (snowflakeData.customer_name) {
  customFieldsText.push(\`Customer: \${snowflakeData.customer_name}\`);
}
if (snowflakeData.ticket_type) {
  customFieldsText.push(\`Type: \${snowflakeData.ticket_type}\`);
}

// Append to notes if we have custom field data
if (customFieldsText.length > 0) {
  const additionalInfo = '\\n\\n--- Auto-enriched from Snowflake ---\\n' + customFieldsText.join('\\n');
  updateFields.notes = (updateFields.notes || taskData.originalTask.notes || '') + additionalInfo;
}

return {
  json: {
    taskId: taskData.taskId,
    updateFields: updateFields,
    foundData: snowflakeData
  }
};`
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
                  notes: '={{ $json.updateFields.notes }}',
                  due_at: '={{ $json.updateFields.due_at }}'
                }
              },
              credentials: {
                asanaApi: newCredential('Asana API')
              },
              position: [1640, 200]
            }
          })
        ),
        // False branch: No missing data - just pass through
        node({
          type: 'n8n-nodes-base.noOp',
          version: 1,
          config: {
            name: 'Task Complete',
            position: [1040, 400]
          }
        })
      ],
      {
        name: 'Has Missing Data?',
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
  );