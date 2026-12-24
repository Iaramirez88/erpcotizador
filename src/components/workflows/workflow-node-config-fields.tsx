'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/components/providers/i18n-provider'
import type { WorkflowNode, WorkflowTriggerConfig } from '@/lib/workflows'
import { categoryLabel, resolveOperationLabel } from '@/lib/workflows/catalog-ui'
import {
  CONDITION_DATA_TYPES,
  CONDITION_OPERATORS,
  HTTP_METHODS,
  WORKFLOW_ACTION_FIELDS,
  WORKFLOW_ACTION_LABELS,
  type WorkflowActionKey,
} from '@/components/workflows/workflow-node-catalog'
import { WorkflowTriggerFields } from '@/components/workflows/workflow-trigger-fields'
import { useWorkflowCatalog } from '@/components/workflows/use-workflow-catalog'
import { WorkflowVariablePicker } from '@/components/workflows/workflow-variable-picker'

type CatalogField = {
  key: string
  label: string
  placeholder?: string
  multiline?: boolean
  type?: 'text' | 'email' | 'number' | 'password' | 'json' | 'boolean' | 'select' | 'date'
  required?: boolean
  options?: Array<{ value: string; label: string }>
}

function asFields(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

export function WorkflowNodeConfigFields({
  node,
  onChange,
  trigger,
  onChangeTrigger,
  webhookToken,
  webhookTestToken,
  variables,
  nodes,
  sample,
}: {
  node: WorkflowNode
  onChange: (key: string, value: unknown) => void
  trigger?: WorkflowTriggerConfig
  onChangeTrigger?: (trigger: WorkflowTriggerConfig) => void
  webhookToken?: string | null
  webhookTestToken?: string | null
  variables?: Record<string, unknown>
  nodes?: WorkflowNode[]
  sample?: unknown
}) {
  const config = node.config ?? {}
  const catalog = useWorkflowCatalog()
  const { t } = useI18n()
  const [activeField, setActiveField] = useState<{ nodeId: string; field: string } | null>(null)

  function focusField(field: string) {
    setActiveField({ nodeId: node.id, field })
  }

  function conditionRules(): Array<Record<string, unknown>> {
    return Array.isArray(config.rules) && config.rules.length
      ? (config.rules as Array<Record<string, unknown>>)
      : [
          {
            field: config.field ?? '',
            operator: config.operator ?? 'eq',
            value: config.value ?? '',
            type: config.type ?? 'auto',
          },
        ]
  }

  function mergeToken(current: string, token: string): string {
    const trimmed = current.trim()
    if (!trimmed) return token
    if (/^\{\{[^{}]+\}\}$/.test(trimmed)) return token
    return `${current}${token}`
  }

  function readFieldValue(fieldKey: string): string {
    if (fieldKey.startsWith('action.')) {
      const key = fieldKey.slice('action.'.length)
      return String(asFields(config.fields)[key] ?? '')
    }
    if (fieldKey.startsWith('rule.')) {
      const [, indexRaw, prop] = fieldKey.split('.')
      const rule = conditionRules()[Number(indexRaw)]
      return rule ? String(rule[prop] ?? '') : ''
    }
    return String(config[fieldKey] ?? '')
  }

  function writeFieldValue(fieldKey: string, value: string): void {
    if (fieldKey.startsWith('action.')) {
      const key = fieldKey.slice('action.'.length)
      onChange('fields', { ...asFields(config.fields), [key]: value })
      return
    }
    if (fieldKey.startsWith('rule.')) {
      const [, indexRaw, prop] = fieldKey.split('.')
      const index = Number(indexRaw)
      const logic = String(config.logic ?? 'AND').toUpperCase() === 'OR' ? 'OR' : 'AND'
      const next = conditionRules().map((rule, i) => (i === index ? { ...rule, [prop]: value } : rule))
      onChange('logic', logic)
      onChange('rules', next)
      return
    }
    onChange(fieldKey, value)
  }

  function insertToken(token: string): void {
    const field = activeField && activeField.nodeId === node.id ? activeField.field : null
    if (!field) return
    writeFieldValue(field, mergeToken(readFieldValue(field), token))
  }

  const variablePicker = (
    <WorkflowVariablePicker
      variables={variables}
      nodes={nodes}
      catalogTree={catalog.tree}
      sample={sample}
      onPick={insertToken}
    />
  )

  if (node.kind === 'TRIGGER') {
    if (trigger && onChangeTrigger) {
      return (
        <div className="grid gap-3">
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            El disparador se configura a nivel del workflow. Estos cambios se guardan con el workflow.
          </p>
          <WorkflowTriggerFields
            trigger={trigger}
            onChange={onChangeTrigger}
            webhookToken={webhookToken}
            webhookTestToken={webhookTestToken}
          />
        </div>
      )
    }
    return (
      <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        El nodo disparador usa la configuración del panel «Disparador» del workflow.
      </p>
    )
  }

  if (node.kind === 'HTTP_REQUEST') {
    const authType = String(config.authType ?? 'none')
    return (
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1.5">
            <Label>Método</Label>
            <Select value={String(config.method ?? 'GET')} onValueChange={(value) => onChange('method', value)}>
              <SelectTrigger className="h-10 rounded-xl bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HTTP_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {method}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Timeout (seg)</Label>
            <Input
              type="number"
              value={String(config.timeoutSeconds ?? 15)}
              onChange={(event) => onChange('timeoutSeconds', Number(event.target.value))}
              className="h-10 rounded-xl"
            />
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label>URL</Label>
          <Input
            value={String(config.url ?? '')}
            onChange={(event) => onChange('url', event.target.value)}
            onFocus={() => focusField('url')}
            placeholder="https://api.example.com/endpoint"
            className="h-10 rounded-xl"
          />
        </div>

        <div className="grid gap-1.5">
          <Label>Autenticación</Label>
          <Select value={authType} onValueChange={(value) => onChange('authType', value)}>
            <SelectTrigger className="h-10 rounded-xl bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sin autenticación</SelectItem>
              <SelectItem value="bearer">Bearer token</SelectItem>
              <SelectItem value="basic">Basic (usuario / contraseña)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {authType === 'bearer' ? (
          <div className="grid gap-1.5">
            <Label>Token</Label>
            <Input
              type="password"
              value={String(config.authToken ?? '')}
              onChange={(event) => onChange('authToken', event.target.value)}
              placeholder="Token de acceso"
              className="h-10 rounded-xl"
            />
          </div>
        ) : null}

        {authType === 'basic' ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label>Usuario</Label>
              <Input
                value={String(config.authUsername ?? '')}
                onChange={(event) => onChange('authUsername', event.target.value)}
                className="h-10 rounded-xl"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Contraseña</Label>
              <Input
                type="password"
                value={String(config.authPassword ?? '')}
                onChange={(event) => onChange('authPassword', event.target.value)}
                className="h-10 rounded-xl"
              />
            </div>
          </div>
        ) : null}

        <div className="grid gap-1.5">
          <Label>Headers (JSON)</Label>
          <Textarea
            value={String(config.headers ?? '')}
            onChange={(event) => onChange('headers', event.target.value)}
            onFocus={() => focusField('headers')}
            rows={3}
            className="rounded-2xl font-mono text-xs"
            placeholder='{"X-Api-Key": "valor"}'
          />
        </div>

        <div className="grid gap-1.5">
          <Label>Query params (JSON)</Label>
          <Textarea
            value={String(config.query ?? '')}
            onChange={(event) => onChange('query', event.target.value)}
            onFocus={() => focusField('query')}
            rows={2}
            className="rounded-2xl font-mono text-xs"
            placeholder='{"page": "1"}'
          />
        </div>

        <div className="grid gap-1.5">
          <Label>Body (JSON o texto)</Label>
          <Textarea
            value={String(config.body ?? '')}
            onChange={(event) => onChange('body', event.target.value)}
            onFocus={() => focusField('body')}
            rows={4}
            className="rounded-2xl font-mono text-xs"
            placeholder='{"nombre": "{{nombre}}"}'
          />
        </div>

        <div className="grid gap-1.5">
          <Label>Guardar respuesta en variable (opcional)</Label>
          <Input
            value={String(config.responseVariable ?? '')}
            onChange={(event) => onChange('responseVariable', event.target.value)}
            onFocus={() => focusField('responseVariable')}
            placeholder="respuesta"
            className="h-10 rounded-xl"
          />
        </div>
        {variablePicker}
      </div>
    )
  }

  if (node.kind === 'CONDITION') {
    const hasGroup = Array.isArray(config.rules) && config.rules.length > 0
    const logic = String(config.logic ?? 'AND').toUpperCase() === 'OR' ? 'OR' : 'AND'
    const rules: Array<Record<string, unknown>> = hasGroup
      ? (config.rules as Array<Record<string, unknown>>)
      : [
          {
            field: config.field ?? '',
            operator: config.operator ?? 'eq',
            value: config.value ?? '',
            type: config.type ?? 'auto',
          },
        ]

    function writeRules(next: Array<Record<string, unknown>>, nextLogic: string = logic) {
      onChange('logic', nextLogic)
      onChange('rules', next)
    }

    function updateRule(index: number, key: string, value: unknown) {
      writeRules(rules.map((rule, i) => (i === index ? { ...rule, [key]: value } : rule)))
    }

    return (
      <div className="grid gap-3">
        {hasGroup ? (
          <div className="grid gap-1.5">
            <Label>Lógica entre reglas</Label>
            <Select value={logic} onValueChange={(value) => writeRules(rules, value)}>
              <SelectTrigger className="h-10 rounded-xl bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AND">Se cumplen TODAS (AND)</SelectItem>
                <SelectItem value="OR">Se cumple ALGUNA (OR)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {rules.map((rule, index) => {
          const operator = String(rule.operator ?? 'eq')
          const opDef = CONDITION_OPERATORS.find((item) => item.value === operator) ?? CONDITION_OPERATORS[0]
          return (
            <div key={index} className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  Regla {index + 1}
                </p>
                {rules.length > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-7 rounded-lg px-2 text-xs text-rose-700 hover:text-rose-700"
                    onClick={() => writeRules(rules.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" />Quitar
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-1.5">
                <Label>Campo / variable</Label>
                <Input
                  value={String(rule.field ?? '')}
                  onChange={(event) => updateRule(index, 'field', event.target.value)}
                  onFocus={() => focusField(`rule.${index}.field`)}
                  placeholder="{{status}}"
                  className="h-10 rounded-xl bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1.5">
                  <Label>Operador</Label>
                  <Select value={operator} onValueChange={(value) => updateRule(index, 'operator', value)}>
                    <SelectTrigger className="h-10 rounded-xl bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONDITION_OPERATORS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Tipo de dato</Label>
                  <Select
                    value={String(rule.type ?? 'auto')}
                    onValueChange={(value) => updateRule(index, 'type', value)}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONDITION_DATA_TYPES.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {opDef.needsValue ? (
                <div className="grid gap-1.5">
                  <Label>Valor</Label>
                  <Input
                    value={String(rule.value ?? '')}
                    onChange={(event) => updateRule(index, 'value', event.target.value)}
                    onFocus={() => focusField(`rule.${index}.value`)}
                    placeholder="valor a comparar"
                    className="h-10 rounded-xl bg-white"
                  />
                </div>
              ) : null}
            </div>
          )
        })}

        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-xl"
          onClick={() =>
            writeRules([...rules, { field: '', operator: 'eq', value: '', type: 'auto' }])
          }
        >
          <Plus className="mr-1.5 h-4 w-4" />Agregar regla
        </Button>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
          <div>
            <p className="text-xs font-medium text-slate-700">Detener si no se cumple</p>
            <p className="text-[11px] text-slate-500">
              Si la condición es falsa y no hay rama «No», el workflow termina.
            </p>
          </div>
          <Switch
            checked={Boolean(config.stopWhenFalse ?? true)}
            onCheckedChange={(value) => onChange('stopWhenFalse', value)}
          />
        </div>
        {variablePicker}
      </div>
    )
  }

  if (node.kind === 'DELAY') {
    return (
      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-1.5">
          <Label>Valor</Label>
          <Input
            type="number"
            value={String(config.value ?? '1')}
            onChange={(event) => onChange('value', event.target.value)}
            className="h-10 rounded-xl"
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Unidad</Label>
          <Select value={String(config.unit ?? 'seconds')} onValueChange={(value) => onChange('unit', value)}>
            <SelectTrigger className="h-10 rounded-xl bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="seconds">Segundos</SelectItem>
              <SelectItem value="minutes">Minutos</SelectItem>
              <SelectItem value="hours">Horas</SelectItem>
              <SelectItem value="days">Días</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    )
  }

  if (node.kind === 'ACTION') {
    const fields = asFields(config.fields)
    const actionKey = String(config.action ?? config.operationKey ?? 'create_lead') || 'create_lead'
    const operations = catalog.tree.flatMap((treeNode) => treeNode.operations)
    const matched = operations.find((op) => op.key === actionKey || op.legacyKeys.includes(actionKey)) ?? null
    const catalogReady = operations.length > 0
    const categoryKey = matched?.category ?? catalog.tree[0]?.category ?? ''
    const categoryNode = catalog.tree.find((item) => item.category === categoryKey) ?? null
    const catalogFields = (matched?.fields ?? []) as unknown as CatalogField[]
    const legacyDefs = WORKFLOW_ACTION_FIELDS[actionKey as WorkflowActionKey] ?? []

    function setField(key: string, value: unknown) {
      onChange('fields', { ...fields, [key]: value })
    }

    function renderField(def: CatalogField) {
      const value = fields[def.key]
      if (def.type === 'boolean') {
        return (
          <Switch
            checked={value === true || value === 'true'}
            onCheckedChange={(checked) => setField(def.key, checked)}
          />
        )
      }
      if (def.type === 'select' && Array.isArray(def.options) && def.options.length > 0) {
        return (
          <Select
            value={String(value ?? def.options[0]?.value ?? '')}
            onValueChange={(next) => setField(def.key, next)}
          >
            <SelectTrigger className="h-10 rounded-xl bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {def.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      }
      if (def.multiline || def.type === 'json') {
        return (
          <Textarea
            value={String(value ?? '')}
            onChange={(event) => setField(def.key, event.target.value)}
            rows={3}
            placeholder={def.placeholder}
            className="rounded-2xl font-mono text-xs"
          />
        )
      }
      const inputType =
        def.type === 'number'
          ? 'number'
          : def.type === 'email'
            ? 'email'
            : def.type === 'password'
              ? 'password'
              : def.type === 'date'
                ? 'date'
                : 'text'
      return (
        <Input
          type={inputType}
          value={String(value ?? '')}
          onChange={(event) => setField(def.key, event.target.value)}
          placeholder={def.placeholder}
          className="h-10 rounded-xl"
        />
      )
    }

    return (
      <div className="grid gap-3">
        {catalogReady && categoryNode ? (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Categoría</Label>
              <Select
                value={categoryNode.category}
                onValueChange={(value) => {
                  const target = catalog.tree.find((item) => item.category === value)
                  const first = target?.operations[0]
                  if (first) onChange('action', first.key)
                }}
              >
                <SelectTrigger className="h-10 rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {catalog.tree.map((item) => (
                    <SelectItem key={item.category} value={item.category}>
                      {categoryLabel(item.category, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Operación</Label>
              <Select
                value={matched?.key ?? categoryNode.operations[0]?.key ?? ''}
                onValueChange={(value) => onChange('action', value)}
              >
                <SelectTrigger className="h-10 rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryNode.operations.map((operation) => (
                    <SelectItem key={operation.key} value={operation.key}>
                      {resolveOperationLabel(operation, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : (
          <div className="grid gap-1.5">
            <Label>Operación</Label>
            <Select value={actionKey} onValueChange={(value) => onChange('action', value)}>
              <SelectTrigger className="h-10 rounded-xl bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(WORKFLOW_ACTION_LABELS) as WorkflowActionKey[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {WORKFLOW_ACTION_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {catalog.loading ? (
              <p className="text-[11px] text-slate-500">Cargando catálogo de operaciones…</p>
            ) : null}
            {catalog.error ? <p className="text-[11px] text-rose-600">{catalog.error}</p> : null}
          </div>
        )}

        {catalogReady && categoryNode ? (
          <>
            {matched?.outputKeys?.length ? (
              <p className="text-[11px] text-slate-500">
                Salidas: {matched.outputKeys.map((key) => `{{steps.<nodo>.${key}}}`).join(' · ')}
              </p>
            ) : null}
            {catalogFields.map((def) => (
              <div
                key={def.key}
                className="grid gap-1.5"
                onFocus={() => focusField(`action.${def.key}`)}
              >
                <Label>
                  {def.label}
                  {def.required ? ' *' : ''}
                </Label>
                {renderField(def)}
              </div>
            ))}
          </>
        ) : (
          legacyDefs.map((def) => (
            <div
              key={def.key}
              className="grid gap-1.5"
              onFocus={() => focusField(`action.${def.key}`)}
            >
              <Label>{def.label}</Label>
              {def.multiline ? (
                <Textarea
                  value={String(fields[def.key] ?? '')}
                  onChange={(event) => setField(def.key, event.target.value)}
                  rows={3}
                  placeholder={def.placeholder}
                  className="rounded-2xl text-xs"
                />
              ) : (
                <Input
                  type={def.type ?? 'text'}
                  value={String(fields[def.key] ?? '')}
                  onChange={(event) => setField(def.key, event.target.value)}
                  placeholder={def.placeholder}
                  className="h-10 rounded-xl"
                />
              )}
            </div>
          ))
        )}

        <p className="text-xs text-slate-500">
          Interpola variables con {'{{campo}}'}, ej. {'{{nombre}}'}, {'{{email}}'}, {'{{respuesta}}'}.
        </p>
        {variablePicker}
      </div>
    )
  }

  return (
    <div className="grid gap-1.5">
      <Label>Texto</Label>
      <Textarea
        value={String(config.text ?? '')}
        onChange={(event) => onChange('text', event.target.value)}
        rows={3}
        placeholder="Nota…"
        className="rounded-2xl text-xs"
      />
    </div>
  )
}

