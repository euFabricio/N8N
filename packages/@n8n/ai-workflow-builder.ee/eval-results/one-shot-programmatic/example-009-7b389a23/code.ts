return workflow('ecommerce-order-processor', 'E-Commerce Order Processing')
  .add(
    trigger({
      type: 'n8n-nodes-base.webhook',
      version: 2.1,
      config: {
        name: 'Order Webhook',
        parameters: {
          httpMethod: 'POST',
          path: 'order-received',
          responseMode: 'onReceived',
          options: {
            responseData: 'Order received and processing'
          }
        },
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Extract Order Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'orderId',
                name: 'orderId',
                value: '={{ $json.body.orderId }}',
                type: 'string'
              },
              {
                id: 'customerEmail',
                name: 'customerEmail',
                value: '={{ $json.body.customerEmail }}',
                type: 'string'
              },
              {
                id: 'customerName',
                name: 'customerName',
                value: '={{ $json.body.customerName }}',
                type: 'string'
              },
              {
                id: 'items',
                name: 'items',
                value: '={{ $json.body.items }}',
                type: 'array'
              },
              {
                id: 'totalAmount',
                name: 'totalAmount',
                value: '={{ $json.body.totalAmount }}',
                type: 'number'
              },
              {
                id: 'orderDate',
                name: 'orderDate',
                value: '={{ $now.toISO() }}',
                type: 'string'
              }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Update Inventory System',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your inventory API endpoint (e.g., https://api.inventory.com/update)'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            orderId: '={{ $json.orderId }}',
            items: '={{ $json.items }}',
            action: 'decrease_stock'
          },
          options: {
            timeout: 10000
          }
        },
        position: [840, 400]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: Inventory update successful
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Prepare Confirmation Email',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                {
                  id: 'emailSubject',
                  name: 'emailSubject',
                  value: '=Order Confirmation - {{ $(\'Extract Order Data\').item.json.orderId }}',
                  type: 'string'
                },
                {
                  id: 'emailBody',
                  name: 'emailBody',
                  value: '=<h2>Thank you for your order!</h2><p>Dear {{ $(\'Extract Order Data\').item.json.customerName }},</p><p>Your order <strong>{{ $(\'Extract Order Data\').item.json.orderId }}</strong> has been confirmed and is being processed.</p><p><strong>Order Details:</strong></p><ul><li>Total Amount: ${{ $(\'Extract Order Data\').item.json.totalAmount }}</li><li>Order Date: {{ $(\'Extract Order Data\').item.json.orderDate }}</li></ul><p>You will receive a shipping notification once your order is dispatched.</p><p>Thank you for shopping with us!</p>',
                  type: 'string'
                },
                {
                  id: 'customerEmail',
                  name: 'customerEmail',
                  value: '={{ $(\'Extract Order Data\').item.json.customerEmail }}',
                  type: 'string'
                },
                {
                  id: 'status',
                  name: 'status',
                  value: 'success',
                  type: 'string'
                }
              ]
            }
          },
          position: [1240, 280]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.emailSend',
          version: 2.1,
          config: {
            name: 'Send Confirmation Email',
            parameters: {
              fromEmail: placeholder('Your sender email (e.g., orders@yourstore.com)'),
              toEmail: '={{ $json.customerEmail }}',
              subject: '={{ $json.emailSubject }}',
              emailFormat: 'html',
              html: '={{ $json.emailBody }}',
              options: {}
            },
            credentials: {
              smtp: newCredential('SMTP Email Account')
            },
            position: [1540, 280]
          }
        })
      ),
      // False branch: Inventory update failed
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Prepare Error Email',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                {
                  id: 'emailSubject',
                  name: 'emailSubject',
                  value: '=Order Processing Issue - {{ $(\'Extract Order Data\').item.json.orderId }}',
                  type: 'string'
                },
                {
                  id: 'emailBody',
                  name: 'emailBody',
                  value: '=<h2>Order Processing Delayed</h2><p>Dear {{ $(\'Extract Order Data\').item.json.customerName }},</p><p>We received your order <strong>{{ $(\'Extract Order Data\').item.json.orderId }}</strong>, but we are currently experiencing a temporary issue with our inventory system.</p><p>Our team has been notified and is working to resolve this. We will send you a confirmation email once your order is successfully processed.</p><p>We apologize for any inconvenience.</p>',
                  type: 'string'
                },
                {
                  id: 'customerEmail',
                  name: 'customerEmail',
                  value: '={{ $(\'Extract Order Data\').item.json.customerEmail }}',
                  type: 'string'
                },
                {
                  id: 'status',
                  name: 'status',
                  value: 'error',
                  type: 'string'
                },
                {
                  id: 'errorDetails',
                  name: 'errorDetails',
                  value: '={{ $json }}',
                  type: 'object'
                }
              ]
            }
          },
          position: [1240, 520]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.emailSend',
          version: 2.1,
          config: {
            name: 'Send Error Notification',
            parameters: {
              fromEmail: placeholder('Your sender email (e.g., orders@yourstore.com)'),
              toEmail: '={{ $json.customerEmail }}',
              subject: '={{ $json.emailSubject }}',
              emailFormat: 'html',
              html: '={{ $json.emailBody }}',
              options: {}
            },
            credentials: {
              smtp: newCredential('SMTP Email Account')
            },
            position: [1540, 520]
          }
        })
      )
    ], {
      name: 'Inventory Update Success?',
      version: 2.3,
      parameters: {
        conditions: {
          conditions: [
            {
              leftValue: '={{ $json.success }}',
              rightValue: true,
              operator: {
                type: 'boolean',
                operation: 'equals'
              }
            }
          ]
        },
        options: {}
      },
      position: [1140, 400]
    })
  )
  .add(
    sticky('## E-Commerce Order Processing\n\nThis workflow:\n1. Receives order via webhook\n2. Extracts order details\n3. Updates inventory system\n4. Sends confirmation or error email to customer\n\n**Setup Required:**\n- Configure webhook path\n- Set inventory API endpoint\n- Configure SMTP credentials', {
      color: 5,
      position: [220, 120],
      width: 380,
      height: 180
    })
  );