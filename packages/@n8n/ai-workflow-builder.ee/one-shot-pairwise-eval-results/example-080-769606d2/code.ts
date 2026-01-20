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
          options: {
            formFields: {
              values: [
                {
                  fieldLabel: 'Upload Image',
                  fieldType: 'file',
                  requiredField: true,
                  acceptFileTypes: 'image/*',
                  multipleFiles: false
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
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Generate Public URL',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Construct the public S3 URL
const bucketName = $input.first().bucketName;
const region = $input.first().region || 'us-east-1';
const fileName = $input.first().fileName;

// S3 public URL format
const publicUrl = \`https://\${bucketName}.s3.\${region}.amazonaws.com/\${fileName}\`;

return [{
  json: {
    publicUrl: publicUrl,
    fileName: fileName,
    bucketName: bucketName,
    uploadedAt: new Date().toISOString()
  }
}];`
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
            responseBody: '={{ { "success": true, "publicUrl": $json.publicUrl, "fileName": $json.fileName, "message": "Image uploaded successfully!" } }}'
          }
        },
        position: [1140, 300]
      }
    })
  );