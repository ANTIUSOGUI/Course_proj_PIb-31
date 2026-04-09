/**
 * КУРСОВОЙ ПРОЕКТ
 * Тема: Разработка приложения по сбору данных (парсера)
 * Дисциплина: Программная инженерия
 */

const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const { Parser } = require('json2csv');

const BASE_URL = 'https://books.toscrape.com/';
// Словарь для нормализации качественных данных (рейтинг) в количественные
const ratingMap = { 'One': 1, 'Two': 2, 'Three': 3, 'Four': 4, 'Five': 5 };

/**
 * Функция формирования пользовательского интерфейса в консоли.
 * Реализует требование методички (п. 5.1) об интуитивном интерфейсе.
 */
function printHeader() {
    console.log('====================================================');
    console.log('   КУРСОВОЙ ПРОЕКТ: СИСТЕМА СБОРА ДАННЫХ (ПАРСЕР)   ');
    console.log('   Объект: Магазин Books to Scrape                  ');
    console.log('   Разработал: студент Пермяков Илья группы ПИб-31  ');
    console.log('====================================================\n');
}

/**
 * Основной алгоритм сбора данных (Extract).
 * Использует асинхронные HTTP-запросы и парсинг DOM-дерева.
 */
async function scrapeData() {
    let currentUrl = 'catalogue/page-1.html';
    let allBooks = []; // Коллекция объектов для хранения результатов
    let hasNextPage = true;

    printHeader();

    while (hasNextPage) {
        try {
            process.stdout.write(`Загрузка страницы ${currentUrl}... `);
            
            // Получение HTML-контента страницы через GET-запрос
            const { data } = await axios.get(BASE_URL + currentUrl);
            const $ = cheerio.load(data); // Инициализация парсера

            // Итерация по элементам коллекции товаров
            $('.product_pod').each((index, element) => {
                const title = $(element).find('h3 a').attr('title');
                const priceText = $(element).find('.price_color').text();
                
                // Преобразование строковых данных в числовой тип (тип Number)
                const priceNumber = parseFloat(priceText.replace('£', ''));
                
                // Извлечение рейтинга и маппинг в числовое значение
                const ratingClass = $(element).find('.star-rating').attr('class').replace('star-rating ', '');
                const ratingNumber = ratingMap[ratingClass] || 0;
                
                // Обработка статуса наличия с локализацией на русский язык
                const rawStock = $(element).find('.instock.availability').text().trim();
                const stockStatus = rawStock.includes('In stock') ? 'В наличии' : 'Нет в наличии';

                // Структурирование данных в объект и добавление в массив
                allBooks.push({
                    title: title,
                    price: priceNumber,
                    rating: ratingNumber,
                    stock: stockStatus
                });
            });

            console.log('OK');

            // Логика пагинации: поиск ссылки на следующий сегмент данных
            const nextButton = $('.next a').attr('href');
            if (nextButton) {
                // Динамическое формирование URL для следующей итерации
                currentUrl = nextButton.startsWith('catalogue/') ? nextButton : 'catalogue/' + nextButton;
            } else {
                hasNextPage = false; // Условие выхода из цикла (страницы закончились)
            }
        } catch (error) {
            console.log('Ошибка при запросе данных');
            hasNextPage = false;
        }
    }
    return allBooks;
}

/**
 * Модуль постобработки и экспорта данных (Transform & Load).
 * Реализует требования методички по сортировке и фильтрации объектов.
 */
function processAndSave(books) {
    console.log('\nНачинаю обработку данных...');

    // 1. Реализация алгоритма сортировки по возрастанию цены
    const sorted = [...books].sort((a, b) => a.price - b.price);
    fs.writeFileSync('sorted_by_price.json', JSON.stringify(sorted, null, 2));
    console.log('Создан файл с сортировкой по цене (JSON)');

    // 2. Фильтрация коллекции по критерию качества (рейтинг 5 звезд)
    const filtered = books.filter(book => book.rating === 5);
    fs.writeFileSync('filtered_high_rating.json', JSON.stringify(filtered, null, 2));
    console.log('Создан файл с фильтрацией (рейтинг 5) (JSON)');

    // 3. Генерация отчетной документации в формате CSV
    const parser = new Parser({ delimiter: ';' });
    const csv = parser.parse(books);
    
    // Запись с использованием BOM для корректной поддержки кириллицы в Excel
    fs.writeFileSync('full_report.csv', '\ufeff' + csv, 'utf-8');
    console.log('Создан итоговый отчет (CSV)');

    console.log(`\nРЕЗУЛЬТАТ: Успешно собрано ${books.length} позиций.`);
}

// Точка входа в программу: запуск асинхронной цепочки функций
scrapeData().then(data => processAndSave(data));