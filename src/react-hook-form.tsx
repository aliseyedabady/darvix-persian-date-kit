import * as React from 'react'
import type { Control, FieldValues, Path, RegisterOptions } from 'react-hook-form'
import { useController } from 'react-hook-form'
import { PersianDatePicker, type PersianDatePickerProps } from './components/PersianDatePicker'
import { PersianTimePicker, type PersianTimePickerProps } from './components/PersianTimePicker'

export type RHFDateValue = Date | null | Date[]

export type UsePersianDatePickerControllerParams<TFieldValues extends FieldValues> = {
  name: Path<TFieldValues>
  control: Control<TFieldValues>
  rules?: RegisterOptions<TFieldValues, Path<TFieldValues>>
  defaultValue?: RHFDateValue
  shouldUnregister?: boolean
} & Omit<PersianDatePickerProps, 'value' | 'onChange'>

/**
 * RHF adapter hook for `PersianDatePicker`.
 *
 * Assumes field value is `Date | null`.
 */
export function usePersianDatePickerController<TFieldValues extends FieldValues>(
  params: UsePersianDatePickerControllerParams<TFieldValues>,
) {
  const { name, control, rules, defaultValue, shouldUnregister, disabled, ...pickerProps } = params

  const { field, fieldState, formState } = useController({
    name,
    control,
    rules,
    defaultValue: (defaultValue ?? null) as never,
    shouldUnregister,
    disabled,
  })

  const value = (field.value ?? null) as RHFDateValue

  const onChange = React.useCallback(
    (date: Date | null | Date[]) => {
      field.onChange(date as never)
    },
    [field],
  )

  return {
    field,
    fieldState,
    formState,
    pickerProps: {
      ...pickerProps,
      value,
      onChange,
      disabled,
    } satisfies PersianDatePickerProps,
  }
}

export type RHF_PersianDatePickerProps<TFieldValues extends FieldValues> = UsePersianDatePickerControllerParams<TFieldValues>

/**
 * RHF adapter component for `PersianDatePicker`.
 *
 * Assumes field value is `Date | null`.
 */
export function RHF_PersianDatePicker<TFieldValues extends FieldValues>(props: RHF_PersianDatePickerProps<TFieldValues>) {
  const { pickerProps } = usePersianDatePickerController(props)
  return <PersianDatePicker {...pickerProps} />
}

export type RHFTimeValue = string | null

export type UsePersianTimePickerControllerParams<TFieldValues extends FieldValues> = {
  name: Path<TFieldValues>
  control: Control<TFieldValues>
  rules?: RegisterOptions<TFieldValues, Path<TFieldValues>>
  defaultValue?: RHFTimeValue
  shouldUnregister?: boolean
} & Omit<PersianTimePickerProps, 'value' | 'onChange'>

/**
 * RHF adapter hook for `PersianTimePicker`.
 * Assumes field value is `string | null` (`HH:mm` / `HH:mm:ss`).
 */
export function usePersianTimePickerController<TFieldValues extends FieldValues>(
  params: UsePersianTimePickerControllerParams<TFieldValues>,
) {
  const { name, control, rules, defaultValue, shouldUnregister, disabled, ...pickerProps } = params

  const { field, fieldState, formState } = useController({
    name,
    control,
    rules,
    defaultValue: (defaultValue ?? null) as never,
    shouldUnregister,
    disabled,
  })

  const value = (field.value ?? null) as RHFTimeValue

  const onChange = React.useCallback(
    (next: string | null) => {
      field.onChange(next as never)
    },
    [field],
  )

  return {
    field,
    fieldState,
    formState,
    pickerProps: {
      ...pickerProps,
      value,
      onChange,
      disabled,
    } satisfies PersianTimePickerProps,
  }
}

export type RHF_PersianTimePickerProps<TFieldValues extends FieldValues> =
  UsePersianTimePickerControllerParams<TFieldValues>

export function RHF_PersianTimePicker<TFieldValues extends FieldValues>(
  props: RHF_PersianTimePickerProps<TFieldValues>,
) {
  const { pickerProps } = usePersianTimePickerController(props)
  return <PersianTimePicker {...pickerProps} />
}


