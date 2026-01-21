return workflow('form-image-upload', 'Form Image Upload to Public URL')
  .add(
    trigger({
      type: 'n8n-nodes-base.formTrigger',
      version: 2.5,
      config: {
        name: 'Image Upload Form',
        parameters: {
          formTitle: 'Upload Your Image',
          formDescription: 'Please upload an image file to get a public URL',
          authentication: 'none',
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'Upload Image',
                  fieldType: 'file',
                  requiredField: true,
                  fieldOptions: {
                    acceptedFileTypes: 'image/*',
                    multipleFiles: false
                  }
                }
              ]
            }
          }
        },
        position: [240, 300]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.awsS3',
      version: 2,
      config: {
        name: 'Upload to S3',
        parameters: {
          resource: 'file',
          operation: 'upload',
          bucketName: placeholder('Your S3 bucket name'),
          fileName: '={{ $json["Upload Image"][0].fileName }}',
          binaryData: true,
          binaryPropertyName: '={{ $json["Upload Image"][0].fieldName }}',
          additionalFields: {
            acl: 'public-read'
          }
        },
        credentials: {
          aws: newCredential('AWS S3 Credentials')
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
        name: 'Format Public URL',
        parameters: {
          mode: 'manual',
          fields: {
            values: [
              {
                name: 'publicUrl',
                stringValue: '=https://{{ $json.bucketName }}.s3.{{ $json.region }}.amazonaws.com/{{ $json.key }}'
              },
              {
                name: 'fileName',
                stringValue: '={{ $json.key }}'
              },
              {
                name: 'message',
                stringValue: 'Image uploaded successfully!'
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
      type: 'n8n-nodes-base.respondToWebhook',
      version: 1.5,
      config: {
        name: 'Return Public URL',
        parameters: {
          options: {
            respondWith: 'json',
            responseBody: '={{ { "success": true, "publicUrl": $json.publicUrl, "fileName": $json.fileName, "message": $json.message } }}'
          }
        },
        position: [1140, 300]
      }
    })
  );