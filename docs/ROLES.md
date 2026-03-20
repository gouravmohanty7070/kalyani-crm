# Role Permissions Matrix

| Permission | Owner | PM | Engineer | Incharge | Supervisor |
|---|:---:|:---:|:---:|:---:|:---:|
| Create Project | ✅ | ✅ | ❌ | ❌ | ❌ |
| Delete Project | ✅ | ❌ | ❌ | ❌ | ❌ |
| Manage Members | ✅ | ✅ | ❌ | ❌ | ❌ |
| Approve Daily Log | ✅ | ✅ | ❌ | ❌ | ❌ |
| Verify Daily Log | ✅ | ✅ | ✅ | ✅ | ❌ |
| Submit Daily Log | ✅ | ✅ | ✅ | ✅ | ✅ |
| Manage Inventory | ✅ | ✅ | ✅ | ✅ | ❌ |
| Approve Purchase | ✅ | ✅ | ❌ | ❌ | ❌ |
| Manage Tasks | ✅ | ✅ | ✅ | ❌ | ❌ |
| View Reports | ✅ | ✅ | ✅ | ✅ | ❌ |
| Manage Settings | ✅ | ❌ | ❌ | ❌ | ❌ |

## Daily Log Workflow

```
Supervisor → Submit → Site Engineer/Incharge → Verify → PM/Owner → Approve
```

Status progression: `draft → submitted → verified → approved`
