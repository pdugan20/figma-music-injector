// Oxlint rules for Figma's dynamic page loading. Replaces Figma's ESLint plugin, which can't
// load with TypeScript 7. typescript/no-deprecated covers the deprecated methods, so these
// cover what Figma's types don't mark as deprecated. They match on names, not types.

const SETTERS = {
  currentPage: 'setCurrentPageAsync',
  effectStyleId: 'setEffectStyleIdAsync',
  fillStyleId: 'setFillStyleIdAsync',
  gridStyleId: 'setGridStyleIdAsync',
  strokeStyleId: 'setStrokeStyleIdAsync',
  textStyleId: 'setTextStyleIdAsync',
  backgroundStyleId: 'setFillStyleIdAsync',
  vectorNetwork: 'setVectorNetworkAsync',
  reactions: 'setReactionsAsync',
}

const GETTERS = {
  instances: 'getInstancesAsync',
  consumers: 'getConsumersAsync',
  mainComponent: 'getMainComponentAsync',
}

const FIND =
  /^(findAll|findAllWithCriteria|findChild|findChildren|findOne|findWidgetNodesByWidgetId)$/

const isFigmaRoot = (node) =>
  node.type === 'MemberExpression' && node.object.name === 'figma' && node.property.name === 'root'

const has = (table, name) => Object.hasOwn(table, name)

export default {
  meta: { name: 'figma' },
  rules: {
    'no-sync-setters': {
      create: (context) => ({
        AssignmentExpression({ left }) {
          if (
            left.type === 'MemberExpression' &&
            !left.computed &&
            has(SETTERS, left.property.name)
          ) {
            const message = 'Use ' + SETTERS[left.property.name] + ' with dynamic page loading.'
            context.report({ node: left, message })
          }
        },
      }),
    },
    'no-sync-getters': {
      create: (context) => ({
        MemberExpression(node) {
          const isWrite = node.parent.type === 'AssignmentExpression' && node.parent.left === node
          if (!isWrite && !node.computed && has(GETTERS, node.property.name)) {
            const message = 'Use ' + GETTERS[node.property.name] + ' with dynamic page loading.'
            context.report({ node, message })
          }
        },
      }),
    },
    'load-all-pages': {
      create: (context) => ({
        CallExpression(node) {
          const { callee } = node
          if (callee.type !== 'MemberExpression') return
          const finds = FIND.test(callee.property.name) && isFigmaRoot(callee.object)
          const listens =
            /^(on|once)$/.test(callee.property.name) &&
            callee.object.name === 'figma' &&
            node.arguments[0]?.value === 'documentchange'
          if (finds || listens) {
            context.report({ node, message: 'Call figma.loadAllPagesAsync() before this.' })
          }
        },
      }),
    },
  },
}
