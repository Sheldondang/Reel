"use client";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Flex, Input, InputNumber, Select, Switch, Typography } from "antd";
import type { ReactNode } from "react";

/** The part of JSON Schema a template's data uses (api huyen_thoai_3d._walk reads the same keys). */
export type Schema = {
  type?: string | string[];
  enum?: (string | number)[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  description?: string;
};

type Json = unknown;
type Obj = Record<string, Json>;

export type FormOptions = {
  /** Vietnamese names of the keys (the schema only has the keys). */
  labels: Record<string, string>;
  /** Keys that are not for a member to edit (fixed values, file names). */
  hidden: string[];
  /** Text areas for these keys. */
  multiline: string[];
  /** The check's message for a path such as `specs[0].anchor`, shown under the field. */
  problems: Record<string, string>;
  /** Names of the enum values (the schema only has the codes). */
  options: Record<string, string>;
  disabled: boolean;
};

const kinds = (schema: Schema): string[] =>
  Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];

function Field({
  label,
  hint,
  problem,
  children,
}: {
  label: string;
  hint?: ReactNode;
  problem?: string;
  children: ReactNode;
}) {
  return (
    <div style={{ marginBottom: 10 }}>
      <Flex justify="space-between" align="baseline" gap={8}>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {label}
        </Typography.Text>
        {hint}
      </Flex>
      {children}
      {problem && (
        <Typography.Text type="danger" style={{ fontSize: 12, display: "block" }}>
          {problem}
        </Typography.Text>
      )}
    </div>
  );
}

function Counter({ value, max }: { value: string; max?: number }) {
  if (max === undefined) return null;
  const over = value.length > max;
  return (
    <Typography.Text type={over ? "danger" : "secondary"} style={{ fontSize: 12 }}>
      {value.length}/{max}
    </Typography.Text>
  );
}

function Leaf({
  schema,
  name,
  path,
  value,
  onChange,
  o,
}: {
  schema: Schema;
  name: string;
  path: string;
  value: Json;
  onChange: (next: Json) => void;
  o: FormOptions;
}) {
  const label = o.labels[name] ?? name;
  const problem = o.problems[path];
  const types = kinds(schema);
  if (schema.enum) {
    return (
      <Field label={label} problem={problem}>
        <Select
          style={{ width: "100%" }}
          disabled={o.disabled}
          status={problem ? "error" : undefined}
          value={(value as string | number | undefined) ?? undefined}
          placeholder="Chọn"
          options={schema.enum.map((code) => ({ value: code, label: o.options[String(code)] ?? String(code) }))}
          onChange={(next) => onChange(next)}
        />
      </Field>
    );
  }
  if (types.includes("boolean")) {
    return (
      <Field label={label} problem={problem}>
        <Switch
          disabled={o.disabled}
          checked={value === true}
          checkedChildren="Có"
          unCheckedChildren="Không"
          onChange={onChange}
        />
      </Field>
    );
  }
  if (types.length === 1 && (types[0] === "integer" || types[0] === "number")) {
    return (
      <Field label={label} problem={problem}>
        <InputNumber
          aria-label={label}
          style={{ width: "100%" }}
          disabled={o.disabled}
          status={problem ? "error" : undefined}
          min={schema.minimum}
          max={schema.maximum}
          precision={types[0] === "integer" ? 0 : undefined}
          value={typeof value === "number" ? value : null}
          onChange={(next) => onChange(next === null ? undefined : next)}
        />
      </Field>
    );
  }
  // Text, or a value that may be a number or text (a spec's "value"): kept as a number when it reads as one.
  const mixed = types.includes("number") && types.includes("string");
  const text = value === undefined || value === null ? "" : String(value);
  const set = (raw: string) =>
    onChange(raw === "" ? undefined : mixed && /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw);
  const area = o.multiline.includes(name);
  const Control = area ? Input.TextArea : Input;
  return (
    <Field label={label} hint={<Counter value={text} max={schema.maxLength} />} problem={problem}>
      <Control
        aria-label={label}
        disabled={o.disabled}
        status={problem ? "error" : undefined}
        value={text}
        {...(area ? { autoSize: { minRows: 2, maxRows: 6 } } : {})}
        onChange={(event) => set(event.target.value)}
      />
    </Field>
  );
}

/** Fields for a JSON value described by `schema`: groups, lists with add and remove, and single values, each with
 * its limit counted and the check's message under it. The data stays one JSON value; the page saves it whole. */
export function SchemaNode({
  schema,
  name,
  path,
  value,
  onChange,
  o,
}: {
  schema: Schema;
  name: string;
  path: string;
  value: Json;
  onChange: (next: Json) => void;
  o: FormOptions;
}) {
  const types = kinds(schema);
  if (types.includes("object") && schema.properties) {
    const obj = (value && typeof value === "object" ? value : {}) as Obj;
    const props = schema.properties;
    const keys = Object.keys(props).filter((key) => !o.hidden.includes(key));
    const body = keys.map((key) => (
      <SchemaNode
        key={key}
        schema={props[key]}
        name={key}
        path={path ? `${path}.${key}` : key}
        value={obj[key]}
        o={o}
        onChange={(next) => {
          const copy = { ...obj };
          if (next === undefined) delete copy[key];
          else copy[key] = next;
          onChange(copy);
        }}
      />
    ));
    if (!path) return <>{body}</>;
    return (
      <fieldset
        style={{
          border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
          borderRadius: 6,
          padding: "8px 12px",
          margin: "0 0 12px",
        }}
      >
        <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>{o.labels[name] ?? name}</legend>
        {body}
        {o.problems[path] && (
          <Typography.Text type="danger" style={{ fontSize: 12 }}>
            {o.problems[path]}
          </Typography.Text>
        )}
      </fieldset>
    );
  }
  if (types.includes("array") && schema.items) {
    const list = Array.isArray(value) ? (value as Json[]) : [];
    const max = schema.maxItems ?? 99;
    const item = schema.items;
    const blank = (): Json => (kinds(item).includes("object") ? {} : "");
    return (
      <fieldset
        style={{
          border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
          borderRadius: 6,
          padding: "8px 12px",
          margin: "0 0 12px",
        }}
      >
        <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>
          {o.labels[name] ?? name}{" "}
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {list.length}
            {schema.maxItems ? `/${schema.maxItems}` : ""} mục{schema.minItems ? `, ít nhất ${schema.minItems}` : ""}
          </Typography.Text>
        </legend>
        {list.map((entry, index) => (
          <Flex key={index} gap={8} align="start" style={{ marginBottom: 6 }}>
            <Typography.Text type="secondary" style={{ minWidth: 18, paddingTop: 4 }}>
              {index + 1}
            </Typography.Text>
            <div style={{ flex: 1 }}>
              <SchemaNode
                schema={{ ...item, description: undefined }}
                name={kinds(item).includes("object") ? `${name}__item` : name}
                path={`${path}[${index}]`}
                value={entry}
                o={{ ...o, labels: { ...o.labels, [`${name}__item`]: `${o.labels[name] ?? name} ${index + 1}` } }}
                onChange={(next) => onChange(list.map((one, i) => (i === index ? next : one)))}
              />
            </div>
            <Button
              size="small"
              type="text"
              aria-label={`Xóa mục ${index + 1} của ${o.labels[name] ?? name}`}
              icon={<DeleteOutlined />}
              disabled={o.disabled}
              onClick={() => onChange(list.filter((_, i) => i !== index))}
            />
          </Flex>
        ))}
        <Button
          size="small"
          icon={<PlusOutlined />}
          disabled={o.disabled || list.length >= max}
          onClick={() => onChange([...list, blank()])}
        >
          Thêm
        </Button>
        {o.problems[path] && (
          <Typography.Text type="danger" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
            {o.problems[path]}
          </Typography.Text>
        )}
      </fieldset>
    );
  }
  return <Leaf schema={schema} name={name} path={path} value={value} onChange={onChange} o={o} />;
}
