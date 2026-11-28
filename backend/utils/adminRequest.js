import mongoose from 'mongoose'

export function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.expose = true
  return error
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function parsePositiveInteger(value, fallback, maximum) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw createHttpError(400, 'Page and limit must be positive whole numbers.')
  }

  const parsed = Number(value)
  if (parsed < 1) {
    throw createHttpError(400, 'Page and limit must be positive whole numbers.')
  }
  return Math.min(parsed, maximum)
}

export function assertValidObjectId(id, resourceName) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw createHttpError(400, `Invalid ${resourceName} ID.`)
  }
}

export async function assertNoDependentRecords(parentModel, parentId, { ignoreModels = [] } = {}) {
  const dependentPaths = mongoose.modelNames()
    .filter((modelName) => modelName !== parentModel.modelName && !ignoreModels.includes(modelName))
    .flatMap((modelName) => {
      const model = mongoose.model(modelName)
      return Object.values(model.schema.paths)
        .filter((schemaPath) => schemaPath.options.ref === parentModel.modelName)
        .map((schemaPath) => ({ model, path: schemaPath.path }))
    })

  for (const { model, path } of dependentPaths) {
    if (await model.exists({ [path]: parentId })) {
      throw createHttpError(
        409,
        `Cannot delete this ${parentModel.modelName.toLowerCase()} while ${model.modelName.toLowerCase()} records depend on it.`,
      )
    }
  }
}
